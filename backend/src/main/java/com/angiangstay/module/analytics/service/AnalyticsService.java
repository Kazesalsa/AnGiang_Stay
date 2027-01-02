package com.angiangstay.module.analytics.service;

import static com.angiangstay.module.analytics.repository.AnalyticsRepository.bd;
import static com.angiangstay.module.analytics.repository.AnalyticsRepository.round2;

import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.*;
import com.angiangstay.module.analytics.repository.AnalyticsRepository;
import com.angiangstay.module.booking.entity.Booking;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.MonthDay;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Nghiệp vụ tổng hợp BI Dashboard (SQL Views V3/V4) & ghi nhận Event Tracking. */
@Service
@RequiredArgsConstructor
public class AnalyticsService {

    private static final Set<String> VALID_ZONES = Set.of("CHAU_DOC", "TINH_BIEN", "TRI_TON", "LONG_XUYEN");
    private static final Set<String> VALID_DEVICES = Set.of("DESKTOP", "MOBILE", "TABLET");
    /** Chỉ chấp nhận sự kiện hành vi từ client public; booking_confirmed chỉ ghi từ luồng thanh toán phía server. */
    private static final Set<String> VALID_CLIENT_EVENTS = Set.of(
        "page_view",
        "homestay_view",
        "select_room",
        "start_checkout",
        "voucher_copy",
        "blog_homestay_click"
    );
    private static final Set<String> SERVER_ONLY_CONVERSION_EVENTS = Set.of(
        "purchase",
        "booking_confirmed"
    );
    private static final List<String[]> FUNNEL_ORDER = List.of(
        new String[] { "page_view", "1. Xem trang" },
        new String[] { "homestay_view", "2. Xem chi tiết Homestay" },
        new String[] { "select_room", "3. Chọn phòng & Ưu đãi" },
        new String[] { "start_checkout", "4. Bắt đầu đặt phòng" },
        new String[] { "booking_confirmed", "5. Xác nhận đặt phòng" }
    );
    private static final Map<String, String> CLIENT_EVENT_ALIASES = Map.of(
        "product_view",
        "homestay_view",
        "add_to_cart",
        "select_room",
        "begin_checkout",
        "start_checkout"
    );
    private static final Map<String, String> UTM_ALIASES = Map.of(
        "organic_google",
        "organic_seo",
        "organic_search",
        "organic_seo",
        "social_facebook",
        "facebook",
        "social_tiktok",
        "tiktok"
    );
    private static final Map<String, String> SEASON_LABELS = Map.of(
        "VIA_BA",
        "Lễ Vía Bà Chúa Xứ",
        "TET",
        "Tết Nguyên Đán",
        "HOLIDAY_30_4",
        "Lễ 30/04 – 01/05",
        "WEEKEND",
        "Cuối tuần (Thứ 6 – Thứ 7)",
        "WEEKDAY",
        "Ngày thường"
    );
    private static final Pattern SESSION_RE = Pattern.compile("[A-Za-z0-9_.:-]{1,80}");
    private static final Pattern UTM_UNSAFE = Pattern.compile("[^A-Za-z0-9_.:-]");
    private static final int SPAM_EVENT_THRESHOLD = 30;
    private static final int SPAM_WINDOW_MINUTES = 5;
    private static final long SPAM_COOLDOWN_MS = SPAM_WINDOW_MINUTES * 60_000L;
    private static final long[] ZERO = { 0, 0 };
    private final ConcurrentHashMap<String, Long> spamAlertCooldown = new ConcurrentHashMap<>();
    private final AnalyticsRepository repo;
    private final SecurityLogService securityLogService;

    private static LocalDate from(LocalDate d) {
        return d != null ? d : LocalDate.of(2026, 1, 1);
    }

    private static LocalDate to(LocalDate d) {
        return d != null ? d : LocalDate.of(2026, 6, 30);
    }

    private static double pct(long part, long whole) {
        return whole > 0 ? round2((part * 100.0) / whole) : 0.0;
    }

    private static BigDecimal div(BigDecimal num, long den) {
        return num.divide(BigDecimal.valueOf(den), 0, RoundingMode.HALF_UP);
    }

    private static String normalizeUtm(String utmSource) {
        if (blank(utmSource) || "ALL".equalsIgnoreCase(utmSource.trim())) return null;
        String clean = sanitizeUtm(utmSource, "").toLowerCase(Locale.ROOT);
        return clean.isEmpty() ? null : UTM_ALIASES.getOrDefault(clean, clean);
    }

    public OverviewResponse getOverview(
        LocalDate fromDate,
        LocalDate toDate,
        String zoneCode,
        String utmSource,
        String deviceType
    ) {
        LocalDate from = from(fromDate),
            to = to(toDate);
        String zone = normalize(zoneCode, VALID_ZONES),
            utm = normalizeUtm(utmSource),
            dev = normalize(deviceType, VALID_DEVICES);
        long days = Math.max(1L, ChronoUnit.DAYS.between(from, to) + 1L);
        int availableRooms = repo.countAvailableRooms(zone);
        long roomNights = Math.max(1L, availableRooms * days);
        Map<String, Object> occ = repo.queryOccupancyAggregates(from, to, zone);
        long occupied = ((Number) occ.get("occupied_room_nights")).longValue();
        BigDecimal occRev = bd(occ.get("room_revenue"));
        BigDecimal adr = occupied > 0 ? div(occRev, occupied) : BigDecimal.ZERO;
        Map<String, Object> fin = repo.queryEscrowAndBookingAggregates(from, to, zone);
        long completed = ((Number) fin.get("completed_bookings")).longValue();
        long cancelled = ((Number) fin.get("cancelled_bookings")).longValue();
        long expired = ((Number) fin.get("expired_bookings")).longValue();
        Map<String, long[]> funnel = repo.queryFunnelCounts(from, to, utm, dev);
        double funnelCr = pct(
            funnel.getOrDefault("booking_confirmed", ZERO)[1],
            funnel.getOrDefault("page_view", ZERO)[1]
        );
        return new OverviewResponse(
            from,
            to,
            zone,
            availableRooms,
            roomNights,
            occupied,
            round2((occupied * 100.0) / roomNights),
            bd(fin.get("completed_room_revenue")),
            bd(fin.get("completed_exp_revenue")),
            bd(fin.get("gmv")),
            adr,
            div(occRev, roomNights),
            completed,
            cancelled,
            expired,
            pct(cancelled, completed + cancelled),
            round2(((Number) fin.get("avg_lead_time_days")).doubleValue()),
            funnelCr,
            repo.countTotalSecurityAlerts(from, to),
            repo.mapEscrow(fin)
        );
    }

    public OccupancyRevparResponse getOccupancyRevpar(LocalDate fromDate, LocalDate toDate, String zoneCode) {
        LocalDate from = from(fromDate),
            to = to(toDate);
        String zone = normalize(zoneCode, VALID_ZONES);
        int rooms = Math.max(1, repo.countAvailableRooms(zone));
        List<DailyOccupancyRevparPoint> daily = new ArrayList<>();
        Map<String, SeasonAcc> seasons = new LinkedHashMap<>();
        for (String tag : List.of("VIA_BA", "TET", "HOLIDAY_30_4", "WEEKEND", "WEEKDAY"))
            seasons.put(tag, new SeasonAcc());
        for (Map<String, Object> r : repo.queryDailyOccupancyRevpar(from, to, zone)) {
            LocalDate day = ((Date) r.get("stay_date")).toLocalDate();
            long occupied = ((Number) r.get("occupied_room_nights")).longValue();
            BigDecimal rev = bd(r.get("room_revenue"));
            double occPct = round2((occupied * 100.0) / rooms);
            String tag = classifySeason(day);
            daily.add(
                new DailyOccupancyRevparPoint(
                    day,
                    occupied,
                    rooms,
                    occPct,
                    rev,
                    occupied > 0 ? div(rev, occupied) : BigDecimal.ZERO,
                    div(rev, rooms),
                    tag
                )
            );
            SeasonAcc acc = seasons.get(tag);
            acc.dayCount++;
            acc.occupied += occupied;
            acc.occPctSum += occPct;
            acc.revenue = acc.revenue.add(rev);
        }
        List<SeasonSummaryItem> breakdown = new ArrayList<>();
        seasons.forEach((tag, a) -> {
            if (a.dayCount > 0) breakdown.add(
                new SeasonSummaryItem(
                    tag,
                    SEASON_LABELS.getOrDefault(tag, tag),
                    a.dayCount,
                    a.occupied,
                    round2(a.occPctSum / a.dayCount),
                    div(a.revenue, (long) a.dayCount * rooms),
                    a.revenue
                )
            );
        });
        return new OccupancyRevparResponse(from, to, zone, daily, breakdown);
    }

    public List<ZoneSummaryItem> getZoneSummaries(LocalDate fromDate, LocalDate toDate) {
        return repo.queryZoneSummaries(from(fromDate), to(toDate));
    }

    public List<HomestayDrilldownItem> getHomestaysByZone(
        String zoneCode,
        LocalDate fromDate,
        LocalDate toDate
    ) {
        return repo.queryHomestaysByZone(normalize(zoneCode, VALID_ZONES), from(fromDate), to(toDate));
    }

    public FunnelTrafficResponse getFunnelAndTraffic(
        LocalDate fromDate,
        LocalDate toDate,
        String zoneCode,
        String utmSource,
        String deviceType
    ) {
        LocalDate from = from(fromDate),
            to = to(toDate);
        String zone = normalize(zoneCode, VALID_ZONES),
            dev = normalize(deviceType, VALID_DEVICES);
        String utm = normalizeUtm(utmSource);
        Map<String, long[]> counts = repo.queryFunnelCounts(from, to, utm, dev);
        long top = counts.getOrDefault("page_view", ZERO)[1],
            prev = top;
        List<FunnelStepItem> steps = new ArrayList<>(FUNNEL_ORDER.size());
        for (int i = 0; i < FUNNEL_ORDER.size(); i++) {
            String key = FUNNEL_ORDER.get(i)[0];
            long[] pair = counts.getOrDefault(key, ZERO);
            double fromPrev = i == 0 ? (pair[1] > 0 ? 100.0 : 0.0) : pct(pair[1], prev);
            steps.add(
                new FunnelStepItem(
                    i + 1,
                    key,
                    FUNNEL_ORDER.get(i)[1],
                    pair[0],
                    pair[1],
                    pct(pair[1], top),
                    fromPrev
                )
            );
            prev = pair[1];
        }
        return new FunnelTrafficResponse(
            from,
            to,
            zone,
            utm,
            dev,
            steps,
            repo.queryTrafficBySource(from, to, dev),
            repo.queryDeviceBreakdown(from, to, utm),
            repo.queryTrafficByCampaign(from, to, dev)
        );
    }

    public SecurityMonitorResponse getSecurityMonitor(
        LocalDate fromDate,
        LocalDate toDate,
        String eventType,
        Integer limit
    ) {
        LocalDate from = from(fromDate),
            to = to(toDate);
        String evType =
            eventType == null || eventType.isBlank() || "ALL".equalsIgnoreCase(eventType.trim())
                ? null
                : eventType.trim();
        int safeLimit = limit == null || limit <= 0 ? 50 : Math.min(limit, 200);
        long totalAlerts = repo.countTotalSecurityAlerts(from, to);
        List<SecurityTypeSummary> byType = repo.querySecurityByType(from, to, totalAlerts);
        long[] pay = repo.queryPaymentErrorCounts(from, to);
        double payErrRate = pct(pay[0], pay[1]);
        long abnormal = byType
            .stream()
            .filter(s -> "ABNORMAL_CANCELLATION".equals(s.eventType()))
            .mapToLong(SecurityTypeSummary::alertCount)
            .sum();
        long bruteForce = byType
            .stream()
            .filter(s -> "BRUTE_FORCE".equals(s.eventType()))
            .mapToLong(SecurityTypeSummary::alertCount)
            .sum();
        List<PaymentErrorDailyPoint> paymentErrorDaily = repo.queryPaymentErrorDaily(from, to);
        long totalSuspiciousAccounts = repo.countSuspiciousAccounts(from, to);
        List<SuspiciousAccountItem> suspiciousAccounts = repo.querySuspiciousAccounts(from, to);
        long totalSuspiciousSessions = repo.countSuspiciousSessions(from, to);
        List<SuspiciousSessionItem> suspiciousSessions = repo.querySuspiciousSessions(from, to);

        List<SecurityRiskIndicator> riskSummary = List.of(
            new SecurityRiskIndicator(
                "PAYMENT_ERROR",
                "Lỗi thanh toán",
                payErrRate + "%",
                payErrRate >= 15.0 ? "CRITICAL" : payErrRate >= 5.0 ? "WARNING" : "NORMAL",
                pay[0] + " / " + pay[1] + " giao dịch"
            ),
            new SecurityRiskIndicator(
                "BRUTE_FORCE",
                "Brute-force đăng nhập",
                String.valueOf(bruteForce),
                bruteForce >= 5 ? "CRITICAL" : bruteForce >= 1 ? "WARNING" : "NORMAL",
                "Lần khóa tạm 15 phút"
            ),
            new SecurityRiskIndicator(
                "ABNORMAL_CANCELLATION",
                "Tài khoản hủy nhiều",
                String.valueOf(totalSuspiciousAccounts),
                totalSuspiciousAccounts >= 3
                    ? "CRITICAL"
                    : totalSuspiciousAccounts > 0 ? "WARNING" : "NORMAL",
                totalSuspiciousAccounts > suspiciousAccounts.size()
                    ? "≥ 2 đơn hủy (bảng Top " + suspiciousAccounts.size() + ")"
                    : "≥ 2 đơn hủy trong kỳ"
            ),
            new SecurityRiskIndicator(
                "CLICK_SPAM",
                "Nghi vấn click ảo",
                String.valueOf(totalSuspiciousSessions),
                totalSuspiciousSessions >= 5
                    ? "CRITICAL"
                    : totalSuspiciousSessions > 0 ? "WARNING" : "NORMAL",
                totalSuspiciousSessions > suspiciousSessions.size()
                    ? "≥ 20 sự kiện, 0 đơn (bảng Top " + suspiciousSessions.size() + ")"
                    : "Phiên ≥ 20 sự kiện, 0 đơn"
            )
        );

        return new SecurityMonitorResponse(
            from,
            to,
            totalAlerts,
            pay[0],
            pay[1],
            payErrRate,
            abnormal,
            byType,
            repo.querySecurityDailySeries(from, to, evType),
            repo.queryRecentSecurityLogs(from, to, evType, safeLimit),
            paymentErrorDaily,
            riskSummary,
            suspiciousAccounts,
            suspiciousSessions
        );
    }

    public boolean trackAffiliateClick(String code) {
        if (blank(code) || code.trim().length() > 40) return false;
        return repo.incrementAffiliateClick(code.trim());
    }

    public List<AffiliateReportItem> getAffiliateReport() {
        return repo.queryAffiliateReport();
    }

    public void recordServerBookingConfirmed(Booking b) {
        if (b == null || b.getId() == null || repo.existsBookingConfirmedEvent(b.getId())) return;
        String sessionId =
            !blank(b.getSessionId()) && SESSION_RE.matcher(b.getSessionId().trim()).matches()
                ? b.getSessionId().trim()
                : "srv_booking_" + b.getId();
        String source = sanitizeUtm(b.getUtmSource(), "direct").toLowerCase(Locale.ROOT);
        source = UTM_ALIASES.getOrDefault(source, source);
        String campaign = sanitizeUtm(b.getUtmCampaign(), "organic");
        String device = normalize(b.getDeviceType(), VALID_DEVICES);
        repo.insertTrackingEvent(
            sessionId,
            b.getUser() != null ? b.getUser().getId() : null,
            b.getId(),
            "booking_confirmed",
            source,
            campaign,
            device != null ? device : "DESKTOP",
            Boolean.TRUE.equals(b.getIsDemo())
        );
    }

    public TrackingEventReceipt recordTrackingEvent(TrackingEventRequest req, String clientIp) {
        String sessionId = blank(req.sessionId())
            ? "web_" + java.util.UUID.randomUUID()
            : req.sessionId().trim();
        if (!SESSION_RE.matcher(sessionId).matches()) throw new BusinessException(
            "INVALID_SESSION",
            "sessionId không hợp lệ (tối đa 80 ký tự: chữ, số, _ . : -)"
        );
        String raw = blank(req.eventName()) ? "page_view" : req.eventName().trim().toLowerCase(Locale.ROOT);
        if (SERVER_ONLY_CONVERSION_EVENTS.contains(raw)) throw new BusinessException(
            "FORBIDDEN_CLIENT_CONVERSION_EVENT",
            "Sự kiện xác nhận giao dịch (purchase/booking_confirmed) chỉ được ghi nhận từ hệ thống thanh toán phía máy chủ"
        );
        String eventName = CLIENT_EVENT_ALIASES.getOrDefault(raw, raw);
        if (!VALID_CLIENT_EVENTS.contains(eventName)) throw new BusinessException(
            "INVALID_EVENT",
            "Tên sự kiện không hợp lệ"
        );
        String device = blank(req.deviceType())
            ? "DESKTOP"
            : req.deviceType().trim().toUpperCase(Locale.ROOT);
        if (!VALID_DEVICES.contains(device)) throw new BusinessException(
            "INVALID_DEVICE",
            "Loại thiết bị không hợp lệ"
        );
        if (req.bookingId() != null && req.bookingId() <= 0) throw new BusinessException(
            "INVALID_ID",
            "bookingId phải là số dương"
        );
        String source = sanitizeUtm(req.utmSource(), "direct").toLowerCase(Locale.ROOT);
        source = UTM_ALIASES.getOrDefault(source, source);
        TrackingEventReceipt receipt = repo.insertTrackingEvent(
            sessionId,
            null,
            req.bookingId(),
            eventName,
            source,
            sanitizeUtm(req.utmCampaign(), "organic"),
            device,
            false
        );
        long recent = repo.countRecentSessionEvents(sessionId, SPAM_WINDOW_MINUTES);
        if (
            recent >= SPAM_EVENT_THRESHOLD &&
            acquireSpamCooldown(sessionId) &&
            !repo.existsRecentBookingSpamLog(sessionId, SPAM_WINDOW_MINUTES)
        ) {
            securityLogService.recordEvent(
                "BOOKING_SPAM",
                null,
                null,
                com.angiangstay.common.security.ClientIpResolver.sanitizeOrDefault(clientIp),
                "/api/v1/public/tracking/events",
                "Phiên " + sessionId + " phát sinh " + recent + " sự kiện trong 5 phút (nghi vấn click ảo)"
            );
        }
        return receipt;
    }

    private boolean acquireSpamCooldown(String sessionId) {
        long now = System.currentTimeMillis();
        if (spamAlertCooldown.size() > 2048) {
            spamAlertCooldown.entrySet().removeIf(e -> now - e.getValue() >= SPAM_COOLDOWN_MS);
        }
        AtomicBoolean acquired = new AtomicBoolean(false);
        spamAlertCooldown.compute(sessionId, (k, last) -> {
            if (last == null || now - last >= SPAM_COOLDOWN_MS) {
                acquired.set(true);
                return now;
            }
            return last;
        });
        return acquired.get();
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    private static String sanitizeUtm(String s, String fallback) {
        if (blank(s)) return fallback;
        String clean = UTM_UNSAFE.matcher(s.trim()).replaceAll("_");
        return clean.length() > 100 ? clean.substring(0, 100) : clean;
    }

    private static String normalize(String s, Set<String> allowed) {
        if (blank(s) || "ALL".equalsIgnoreCase(s.trim())) return null;
        String up = s.trim().toUpperCase(Locale.ROOT);
        return allowed.contains(up) ? up : null;
    }

    private static String classifySeason(LocalDate d) {
        MonthDay md = MonthDay.from(d);
        if (!md.isBefore(MonthDay.of(6, 6)) && !md.isAfter(MonthDay.of(6, 12))) return "VIA_BA";
        if (!md.isBefore(MonthDay.of(2, 14)) && !md.isAfter(MonthDay.of(2, 22))) return "TET";
        if (md.equals(MonthDay.of(4, 30)) || md.equals(MonthDay.of(5, 1))) return "HOLIDAY_30_4";
        DayOfWeek dow = d.getDayOfWeek();
        return dow == DayOfWeek.FRIDAY || dow == DayOfWeek.SATURDAY ? "WEEKEND" : "WEEKDAY";
    }

    private static final class SeasonAcc {

        int dayCount;
        long occupied;
        double occPctSum;
        BigDecimal revenue = BigDecimal.ZERO;
    }
}
