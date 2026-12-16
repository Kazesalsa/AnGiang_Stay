package com.angiangstay.module.analytics.service;

import com.angiangstay.module.analytics.dto.AnalyticsDtos.DailyOccupancyRevparPoint;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.DeviceBreakdownItem;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.EscrowSummary;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.FunnelStepItem;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.FunnelTrafficResponse;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.HomestayDrilldownItem;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.OccupancyRevparResponse;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.OverviewResponse;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.SeasonSummaryItem;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.SecurityDailyPoint;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.SecurityLogItem;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.SecurityMonitorResponse;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.SecurityTypeSummary;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.TrackingEventReceipt;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.TrackingEventRequest;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.TrafficAttributionItem;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.ZoneSummaryItem;
import com.angiangstay.module.analytics.repository.AnalyticsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Nghiệp vụ tổng hợp BI Dashboard (05 SQL Views V3/V4) & ghi nhận Event Tracking thực tế.
 */
@Service
@RequiredArgsConstructor
public class AnalyticsService {

    public static final LocalDate DEFAULT_FROM = LocalDate.of(2026, 1, 1);
    public static final LocalDate DEFAULT_TO = LocalDate.of(2026, 6, 30);

    private static final Set<String> VALID_ZONES = Set.of("CHAU_DOC", "TINH_BIEN", "TRI_TON", "LONG_XUYEN");
    private static final Set<String> VALID_DEVICES = Set.of("DESKTOP", "MOBILE", "TABLET");
    private static final List<String[]> FUNNEL_ORDER = List.of(
            new String[]{"page_view", "1. Xem trang (page_view)"},
            new String[]{"homestay_view", "2. Xem Homestay (homestay_view)"},
            new String[]{"select_room", "3. Chọn phòng / Voucher (select_room)"},
            new String[]{"start_checkout", "4. Bắt đầu đặt (start_checkout)"},
            new String[]{"booking_confirmed", "5. Xác nhận đặt phòng (booking_confirmed)"}
    );
    private static final Map<String, String> EVENT_NAME_ALIASES = Map.of(
            "product_view", "homestay_view",
            "add_to_cart", "select_room",
            "begin_checkout", "start_checkout",
            "purchase", "booking_confirmed"
    );
    private static final Map<String, String> UTM_SOURCE_ALIASES = Map.of(
            "organic_google", "organic_seo",
            "social_facebook", "facebook",
            "social_tiktok", "tiktok"
    );
    private static final Map<String, String> SEASON_LABELS = Map.of(
            "VIA_BA", "Lễ Vía Bà Chúa Xứ (06–12/06)",
            "TET", "Tết Nguyên Đán (14–22/02)",
            "HOLIDAY_30_4", "Lễ 30/04 – 01/05",
            "WEEKEND", "Cuối tuần (Thứ 6 – Thứ 7)",
            "WEEKDAY", "Ngày thường"
    );

    private final AnalyticsRepository repo;

    public OverviewResponse getOverview(LocalDate fromDate, LocalDate toDate, String zoneCode) {
        LocalDate from = fromDate != null ? fromDate : DEFAULT_FROM;
        LocalDate to = toDate != null ? toDate : DEFAULT_TO;
        String zone = normalizeZone(zoneCode);

        long days = Math.max(1L, ChronoUnit.DAYS.between(from, to) + 1L);
        int availableRooms = repo.countAvailableRooms(zone);
        long availableRoomNights = Math.max(1L, availableRooms * days);

        Map<String, Object> occ = repo.queryOccupancyAggregates(from, to, zone);
        long occupiedRoomNights = ((Number) occ.get("occupied_room_nights")).longValue();
        BigDecimal occRoomRev = toBd(occ.get("room_revenue"));

        double occPct = round2(occupiedRoomNights * 100.0 / availableRoomNights);
        BigDecimal adr = occupiedRoomNights > 0
                ? occRoomRev.divide(BigDecimal.valueOf(occupiedRoomNights), 0, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        BigDecimal revpar = occRoomRev.divide(BigDecimal.valueOf(availableRoomNights), 0, RoundingMode.HALF_UP);

        Map<String, Object> fin = repo.queryEscrowAndBookingAggregates(from, to, zone);
        long completed = ((Number) fin.get("completed_bookings")).longValue();
        long cancelled = ((Number) fin.get("cancelled_bookings")).longValue();
        long expired = ((Number) fin.get("expired_bookings")).longValue();
        long paidTotal = completed + cancelled;
        double cancelPct = paidTotal > 0 ? round2(cancelled * 100.0 / paidTotal) : 0.0;
        double avgLeadTime = round2(((Number) fin.get("avg_lead_time_days")).doubleValue());

        EscrowSummary escrow = repo.mapEscrow(fin);

        Map<String, long[]> funnel = repo.queryFunnelCounts(from, to, zone, null, null);
        long pvSessions = funnel.getOrDefault("page_view", new long[]{0, 0})[1];
        long purchaseSessions = funnel.getOrDefault("booking_confirmed", new long[]{0, 0})[1];
        double funnelCr = pvSessions > 0 ? round2(purchaseSessions * 100.0 / pvSessions) : 0.0;

        long totalAlerts = repo.countTotalSecurityAlerts(from, to);

        return new OverviewResponse(
                from, to, zone,
                availableRooms, availableRoomNights, occupiedRoomNights, occPct,
                toBd(fin.get("completed_room_revenue")),
                toBd(fin.get("completed_exp_revenue")),
                toBd(fin.get("gmv")),
                adr, revpar,
                completed, cancelled, expired, cancelPct,
                avgLeadTime, funnelCr, totalAlerts,
                escrow
        );
    }

    public OccupancyRevparResponse getOccupancyRevpar(LocalDate fromDate, LocalDate toDate, String zoneCode) {
        LocalDate from = fromDate != null ? fromDate : DEFAULT_FROM;
        LocalDate to = toDate != null ? toDate : DEFAULT_TO;
        String zone = normalizeZone(zoneCode);

        int availableRooms = Math.max(1, repo.countAvailableRooms(zone));
        List<Map<String, Object>> rows = repo.queryDailyOccupancyRevpar(from, to, zone);

        List<DailyOccupancyRevparPoint> dailySeries = new ArrayList<>(rows.size());
        Map<String, SeasonAcc> seasonAccMap = new LinkedHashMap<>();
        for (String tag : List.of("VIA_BA", "TET", "HOLIDAY_30_4", "WEEKEND", "WEEKDAY")) {
            seasonAccMap.put(tag, new SeasonAcc());
        }

        for (Map<String, Object> r : rows) {
            LocalDate stayDate = ((Date) r.get("stay_date")).toLocalDate();
            long occupied = ((Number) r.get("occupied_room_nights")).longValue();
            BigDecimal roomRev = toBd(r.get("room_revenue"));
            double occPct = round2(occupied * 100.0 / availableRooms);
            BigDecimal adr = occupied > 0
                    ? roomRev.divide(BigDecimal.valueOf(occupied), 0, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO;
            BigDecimal revpar = roomRev.divide(BigDecimal.valueOf(availableRooms), 0, RoundingMode.HALF_UP);
            String seasonTag = classifySeason(stayDate);

            dailySeries.add(new DailyOccupancyRevparPoint(
                    stayDate, occupied, availableRooms, occPct, roomRev, adr, revpar, seasonTag
            ));

            SeasonAcc acc = seasonAccMap.get(seasonTag);
            acc.dayCount++;
            acc.occupiedRoomNights += occupied;
            acc.occPctSum += occPct;
            acc.totalRoomRevenue = acc.totalRoomRevenue.add(roomRev);
        }

        List<SeasonSummaryItem> seasonBreakdown = new ArrayList<>();
        for (Map.Entry<String, SeasonAcc> entry : seasonAccMap.entrySet()) {
            String tag = entry.getKey();
            SeasonAcc acc = entry.getValue();
            if (acc.dayCount == 0) continue;
            double avgOcc = round2(acc.occPctSum / acc.dayCount);
            BigDecimal avgRevpar = acc.totalRoomRevenue.divide(
                    BigDecimal.valueOf((long) acc.dayCount * availableRooms), 0, RoundingMode.HALF_UP
            );
            seasonBreakdown.add(new SeasonSummaryItem(
                    tag,
                    SEASON_LABELS.getOrDefault(tag, tag),
                    acc.dayCount,
                    acc.occupiedRoomNights,
                    avgOcc,
                    avgRevpar,
                    acc.totalRoomRevenue
            ));
        }

        return new OccupancyRevparResponse(from, to, zone, dailySeries, seasonBreakdown);
    }

    public List<ZoneSummaryItem> getZoneSummaries(LocalDate fromDate, LocalDate toDate) {
        LocalDate from = fromDate != null ? fromDate : DEFAULT_FROM;
        LocalDate to = toDate != null ? toDate : DEFAULT_TO;
        return repo.queryZoneSummaries(from, to);
    }

    public List<HomestayDrilldownItem> getHomestaysByZone(String zoneCode, LocalDate fromDate, LocalDate toDate) {
        LocalDate from = fromDate != null ? fromDate : DEFAULT_FROM;
        LocalDate to = toDate != null ? toDate : DEFAULT_TO;
        return repo.queryHomestaysByZone(normalizeZone(zoneCode), from, to);
    }

    public FunnelTrafficResponse getFunnelAndTraffic(
            LocalDate fromDate, LocalDate toDate, String zoneCode, String utmSource, String deviceType
    ) {
        LocalDate from = fromDate != null ? fromDate : DEFAULT_FROM;
        LocalDate to = toDate != null ? toDate : DEFAULT_TO;
        String zone = normalizeZone(zoneCode);
        String utm = normalizeText(utmSource);
        String dev = normalizeDevice(deviceType);

        Map<String, long[]> counts = repo.queryFunnelCounts(from, to, zone, utm, dev);
        long topSessions = counts.getOrDefault("page_view", new long[]{0, 0})[1];
        long prevSessions = topSessions;

        List<FunnelStepItem> steps = new ArrayList<>(FUNNEL_ORDER.size());
        for (int i = 0; i < FUNNEL_ORDER.size(); i++) {
            String key = FUNNEL_ORDER.get(i)[0];
            String label = FUNNEL_ORDER.get(i)[1];
            long[] pair = counts.getOrDefault(key, new long[]{0, 0});
            long evCnt = pair[0];
            long sessCnt = pair[1];
            double fromTop = topSessions > 0 ? round2(sessCnt * 100.0 / topSessions) : 0.0;
            double fromPrev = (i == 0)
                    ? (sessCnt > 0 ? 100.0 : 0.0)
                    : (prevSessions > 0 ? round2(sessCnt * 100.0 / prevSessions) : 0.0);
            steps.add(new FunnelStepItem(i + 1, key, label, evCnt, sessCnt, fromTop, fromPrev));
            prevSessions = sessCnt;
        }

        List<TrafficAttributionItem> bySource = repo.queryTrafficBySource(from, to, zone, dev);
        List<DeviceBreakdownItem> byDevice = repo.queryDeviceBreakdown(from, to, zone, utm);

        return new FunnelTrafficResponse(from, to, zone, utm, dev, steps, bySource, byDevice);
    }

    public SecurityMonitorResponse getSecurityMonitor(
            LocalDate fromDate, LocalDate toDate, String eventType, Integer limit
    ) {
        LocalDate from = fromDate != null ? fromDate : DEFAULT_FROM;
        LocalDate to = toDate != null ? toDate : DEFAULT_TO;
        String evType = normalizeText(eventType);
        int safeLimit = (limit == null || limit <= 0) ? 50 : Math.min(limit, 200);

        long totalAlerts = repo.countTotalSecurityAlerts(from, to);
        List<SecurityTypeSummary> byType = repo.querySecurityByType(from, to, totalAlerts);
        List<SecurityDailyPoint> dailySeries = repo.querySecurityDailySeries(from, to, evType);
        List<SecurityLogItem> recentLogs = repo.queryRecentSecurityLogs(from, to, evType, safeLimit);

        long[] payCounts = repo.queryPaymentErrorCounts(from, to);
        long failedPay = payCounts[0];
        long totalPay = payCounts[1];
        double payErrRate = totalPay > 0 ? round2(failedPay * 100.0 / totalPay) : 0.0;

        long abnormalCancel = byType.stream()
                .filter(s -> "ABNORMAL_CANCELLATION".equals(s.eventType()))
                .mapToLong(SecurityTypeSummary::alertCount)
                .sum();

        return new SecurityMonitorResponse(
                from, to, totalAlerts, failedPay, totalPay, payErrRate,
                abnormalCancel, byType, dailySeries, recentLogs
        );
    }

    public TrackingEventReceipt recordTrackingEvent(TrackingEventRequest req) {
        String sessionId = (req.sessionId() == null || req.sessionId().isBlank())
                ? "web_anon_" + System.currentTimeMillis()
                : req.sessionId().trim();
        if (sessionId.length() > 80) sessionId = sessionId.substring(0, 80);

        String rawEvent = (req.eventName() == null || req.eventName().isBlank())
                ? "page_view"
                : req.eventName().trim().toLowerCase(Locale.ROOT);
        String eventName = EVENT_NAME_ALIASES.getOrDefault(rawEvent, rawEvent);
        if (eventName.length() > 50) eventName = eventName.substring(0, 50);

        String rawUtm = (req.utmSource() == null || req.utmSource().isBlank())
                ? "direct"
                : req.utmSource().trim().toLowerCase(Locale.ROOT);
        String utmSource = UTM_SOURCE_ALIASES.getOrDefault(rawUtm, rawUtm);
        if (utmSource.length() > 100) utmSource = utmSource.substring(0, 100);

        String utmCampaign = (req.utmCampaign() == null || req.utmCampaign().isBlank())
                ? "organic"
                : req.utmCampaign().trim();
        if (utmCampaign.length() > 100) utmCampaign = utmCampaign.substring(0, 100);

        String deviceType = normalizeDevice(req.deviceType());
        if (deviceType == null) deviceType = "DESKTOP";

        boolean isDemo = Boolean.TRUE.equals(req.isDemo());

        return repo.insertTrackingEvent(
                sessionId, req.userId(), req.bookingId(), eventName,
                utmSource, utmCampaign, deviceType, isDemo
        );
    }

    /**
     * Phân loại mùa vụ khớp 100% docs/kpi-dictionary.md (lấy ưu tiên MAX, không nhân chồng).
     */
    private static String classifySeason(LocalDate d) {
        // Lễ Vía Bà Chúa Xứ: 06/06 - 12/06/2026
        if (!d.isBefore(LocalDate.of(2026, 6, 6)) && !d.isAfter(LocalDate.of(2026, 6, 12))) {
            return "VIA_BA";
        }
        // Tuần Tết Nguyên Đán: 14/02 - 22/02/2026
        if (!d.isBefore(LocalDate.of(2026, 2, 14)) && !d.isAfter(LocalDate.of(2026, 2, 22))) {
            return "TET";
        }
        // Lễ 30/04 - 01/05/2026
        if (d.equals(LocalDate.of(2026, 4, 30)) || d.equals(LocalDate.of(2026, 5, 1))) {
            return "HOLIDAY_30_4";
        }
        DayOfWeek dow = d.getDayOfWeek();
        if (dow == DayOfWeek.FRIDAY || dow == DayOfWeek.SATURDAY) {
            return "WEEKEND";
        }
        return "WEEKDAY";
    }

    private static String normalizeZone(String z) {
        if (z == null || z.isBlank() || "ALL".equalsIgnoreCase(z.trim())) return null;
        String up = z.trim().toUpperCase(Locale.ROOT);
        return VALID_ZONES.contains(up) ? up : null;
    }

    private static String normalizeDevice(String d) {
        if (d == null || d.isBlank() || "ALL".equalsIgnoreCase(d.trim())) return null;
        String up = d.trim().toUpperCase(Locale.ROOT);
        return VALID_DEVICES.contains(up) ? up : null;
    }

    private static String normalizeText(String s) {
        if (s == null || s.isBlank() || "ALL".equalsIgnoreCase(s.trim())) return null;
        return s.trim();
    }

    private static BigDecimal toBd(Object val) {
        if (val == null) return BigDecimal.ZERO;
        if (val instanceof BigDecimal b) return b;
        return new BigDecimal(val.toString());
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private static final class SeasonAcc {
        int dayCount = 0;
        long occupiedRoomNights = 0;
        double occPctSum = 0.0;
        BigDecimal totalRoomRevenue = BigDecimal.ZERO;
    }
}
