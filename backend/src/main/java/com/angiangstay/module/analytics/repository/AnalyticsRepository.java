package com.angiangstay.module.analytics.repository;

import static java.sql.Types.*;

import com.angiangstay.module.analytics.dto.AnalyticsDtos.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** Truy vấn Analytical Views (V3/V4) & bảng hành vi/an toàn. Loại trừ dữ liệu Demo; chỉ dùng named bind parameter. */
@Repository
@RequiredArgsConstructor
public class AnalyticsRepository {

    private static final String TE_FROM =
        """
        FROM tracking_events te
        LEFT JOIN bookings b ON b.id = te.booking_id
        WHERE te.is_demo = FALSE
          AND (b.id IS NULL OR b.is_demo = FALSE)
          AND DATE(te.event_time) BETWEEN :fromDate AND :toDate
        """;
    private static final String TE_DEV = "  AND (:deviceType IS NULL OR te.device_type::TEXT = :deviceType)\n";
    private static final String TE_BUY_DEDUP =
        """
        te_buy AS (
          SELECT DISTINCT ON (booking_id) booking_id, utm_source, utm_campaign, device_type
          FROM tracking_events
          WHERE is_demo = FALSE AND booking_id IS NOT NULL AND event_name = 'booking_confirmed'
          ORDER BY booking_id, id DESC
        )
        """;
    private final NamedParameterJdbcTemplate jdbc;

    private static String normUtm(String expr) {
        String base = "LOWER(COALESCE(NULLIF(TRIM(" + expr + "), ''), 'direct'))";
        return "CASE " +
            base +
            " WHEN 'organic_google' THEN 'organic_seo'" +
            " WHEN 'organic_search' THEN 'organic_seo'" +
            " WHEN 'social_facebook' THEN 'facebook'" +
            " WHEN 'social_tiktok' THEN 'tiktok'" +
            " ELSE " +
            base +
            " END";
    }

    private static MapSqlParameterSource p(
        LocalDate from,
        LocalDate to,
        String zone,
        String utm,
        String device
    ) {
        return new MapSqlParameterSource()
            .addValue("fromDate", from)
            .addValue("toDate", to)
            .addValue("zoneCode", zone, VARCHAR)
            .addValue("utmSource", utm, VARCHAR)
            .addValue("deviceType", device, VARCHAR);
    }

    private static MapSqlParameterSource p(LocalDate from, LocalDate to, String zone) {
        return p(from, to, zone, null, null);
    }

    public int countAvailableRooms(String zoneCode) {
        Integer n = jdbc.queryForObject(
            "SELECT COALESCE(SUM(total_rooms), 0) FROM vw_dashboard_zone_summary " +
                "WHERE (:zoneCode IS NULL OR zone_code::TEXT = :zoneCode)",
            p(null, null, zoneCode),
            Integer.class
        );
        return n != null ? n : 0;
    }

    public Map<String, Object> queryOccupancyAggregates(LocalDate from, LocalDate to, String zone) {
        return jdbc.queryForMap(
            """
            SELECT COALESCE(SUM(occupied_room_nights), 0) AS occupied_room_nights, COALESCE(SUM(room_revenue), 0) AS room_revenue
            FROM vw_dashboard_daily_occupancy_revpar
            WHERE stay_date BETWEEN :fromDate AND :toDate AND (:zoneCode IS NULL OR zone_code::TEXT = :zoneCode) """,
            p(from, to, zone)
        );
    }

    public Map<String, Object> queryEscrowAndBookingAggregates(LocalDate from, LocalDate to, String zone) {
        String c = "FILTER (WHERE booking_status = 'COMPLETED')",
            cc = "FILTER (WHERE booking_status IN ('COMPLETED','CANCELLED'))";
        return jdbc.queryForMap(
            """
            SELECT COUNT(*) %1$s AS completed_bookings, COUNT(*) FILTER (WHERE booking_status = 'CANCELLED') AS cancelled_bookings,
              COUNT(*) FILTER (WHERE booking_status = 'EXPIRED') AS expired_bookings,
              COALESCE(AVG(lead_time_days) %1$s, 0) AS avg_lead_time_days, COALESCE(SUM(room_revenue) %1$s, 0) AS completed_room_revenue,
              COALESCE(SUM(experience_revenue) %1$s, 0) AS completed_exp_revenue, COALESCE(SUM(gmv) %1$s, 0) AS gmv,
              COALESCE(SUM(total_amount) %2$s, 0) AS total_collected, COALESCE(SUM(refund_amount) %2$s, 0) AS total_refunded,
              COALESCE(SUM(host_85_amount) %2$s, 0) AS host_85_total, COALESCE(SUM(platform_15_fee) %2$s, 0) AS platform_15_total,
              COALESCE(SUM(experience_margin) %2$s, 0) AS exp_margin_total, COALESCE(SUM(voucher_cost) %1$s, 0) AS voucher_cost_total,
              COALESCE(SUM(partner_cost) %2$s, 0) AS partner_cost_total, COALESCE(SUM(platform_net_revenue) %2$s, 0) AS platform_net_revenue,
              COALESCE(MAX(ABS(escrow_balance_diff)) %2$s, 0) AS max_escrow_diff
            FROM vw_dashboard_escrow_financials
            WHERE check_in BETWEEN :fromDate AND :toDate AND (:zoneCode IS NULL OR zone_code::TEXT = :zoneCode)
            """.formatted(c, cc),
            p(from, to, zone)
        );
    }

    public EscrowSummary mapEscrow(Map<String, Object> r) {
        return new EscrowSummary(
            bd(r.get("total_collected")),
            bd(r.get("total_refunded")),
            bd(r.get("host_85_total")),
            bd(r.get("platform_15_total")),
            bd(r.get("exp_margin_total")),
            bd(r.get("voucher_cost_total")),
            bd(r.get("partner_cost_total")),
            bd(r.get("platform_net_revenue")),
            bd(r.get("max_escrow_diff"))
        );
    }

    public List<Map<String, Object>> queryDailyOccupancyRevpar(LocalDate from, LocalDate to, String zone) {
        return jdbc.queryForList(
            """
            WITH calendar AS (SELECT generate_series(:fromDate::DATE, :toDate::DATE, INTERVAL '1 day')::DATE AS stay_date),
            daily AS (
              SELECT stay_date, COALESCE(SUM(occupied_room_nights), 0) AS occupied_room_nights, COALESCE(SUM(room_revenue), 0) AS room_revenue
              FROM vw_dashboard_daily_occupancy_revpar
              WHERE stay_date BETWEEN :fromDate AND :toDate AND (:zoneCode IS NULL OR zone_code::TEXT = :zoneCode)
              GROUP BY stay_date)
            SELECT c.stay_date, COALESCE(d.occupied_room_nights, 0) AS occupied_room_nights, COALESCE(d.room_revenue, 0) AS room_revenue
            FROM calendar c LEFT JOIN daily d ON d.stay_date = c.stay_date
            ORDER BY c.stay_date ASC
            """,
            p(from, to, zone)
        );
    }

    public List<ZoneSummaryItem> queryZoneSummaries(LocalDate from, LocalDate to) {
        long days = Math.max(1L, ChronoUnit.DAYS.between(from, to) + 1L);
        return jdbc.query(
            """
            WITH occ AS (
              SELECT zone_code::TEXT AS zone_code, COALESCE(SUM(occupied_room_nights), 0) AS occupied_room_nights,
                     COALESCE(SUM(room_revenue), 0) AS occ_room_revenue
              FROM vw_dashboard_daily_occupancy_revpar WHERE stay_date BETWEEN :fromDate AND :toDate GROUP BY zone_code
            ), bk AS (
              SELECT zone_code::TEXT AS zone_code, COUNT(*) FILTER (WHERE booking_status = 'COMPLETED') AS completed_bookings,
                COUNT(*) FILTER (WHERE booking_status = 'CANCELLED') AS cancelled_bookings,
                COALESCE(SUM(room_revenue) FILTER (WHERE booking_status = 'COMPLETED'), 0) AS completed_room_revenue,
                COALESCE(SUM(experience_revenue) FILTER (WHERE booking_status = 'COMPLETED'), 0) AS completed_experience_revenue,
                COALESCE(SUM(gmv) FILTER (WHERE booking_status = 'COMPLETED'), 0) AS gmv
              FROM vw_dashboard_escrow_financials WHERE check_in BETWEEN :fromDate AND :toDate GROUP BY zone_code
            ), rt AS (
              SELECT z.code::TEXT AS zone_code, COALESCE(ROUND(AVG(h.avg_rating)::NUMERIC, 2), 0) AS avg_rating
              FROM zones z LEFT JOIN homestays h ON h.zone_id = z.id AND h.approval_status = 'APPROVED' GROUP BY z.code
            )
            SELECT v.zone_code::TEXT AS zone_code, v.zone_name, v.center_lat, v.center_lng, v.total_homestays, v.total_rooms,
              COALESCE(bk.completed_bookings, 0) AS completed_bookings, COALESCE(bk.cancelled_bookings, 0) AS cancelled_bookings,
              COALESCE(occ.occupied_room_nights, 0) AS occupied_room_nights, COALESCE(occ.occ_room_revenue, 0) AS occ_room_revenue,
              COALESCE(bk.completed_room_revenue, 0) AS completed_room_revenue,
              COALESCE(bk.completed_experience_revenue, 0) AS completed_experience_revenue,
              COALESCE(bk.gmv, 0) AS gmv, COALESCE(rt.avg_rating, 0) AS avg_rating
            FROM vw_dashboard_zone_summary v
            LEFT JOIN occ ON occ.zone_code = v.zone_code::TEXT
            LEFT JOIN bk  ON bk.zone_code  = v.zone_code::TEXT
            LEFT JOIN rt  ON rt.zone_code  = v.zone_code::TEXT
            ORDER BY COALESCE(bk.gmv, 0) DESC, v.zone_code ASC
            """,
            p(from, to, null),
            (rs, i) -> {
                int rooms = rs.getInt("total_rooms");
                long occupied = rs.getLong("occupied_room_nights"),
                    available = Math.max(1L, rooms * days);
                return new ZoneSummaryItem(
                    rs.getString("zone_code"),
                    rs.getString("zone_name"),
                    rs.getDouble("center_lat"),
                    rs.getDouble("center_lng"),
                    rs.getInt("total_homestays"),
                    rooms,
                    rs.getLong("completed_bookings"),
                    rs.getLong("cancelled_bookings"),
                    occupied,
                    round2((occupied * 100.0) / available),
                    rs.getBigDecimal("completed_room_revenue"),
                    rs.getBigDecimal("completed_experience_revenue"),
                    rs.getBigDecimal("gmv"),
                    rs
                        .getBigDecimal("occ_room_revenue")
                        .divide(BigDecimal.valueOf(available), 0, RoundingMode.HALF_UP),
                    rs.getDouble("avg_rating")
                );
            }
        );
    }

    public List<HomestayDrilldownItem> queryHomestaysByZone(String zone, LocalDate from, LocalDate to) {
        return jdbc.query(
            """
            WITH room_cnt AS (
              SELECT rt.homestay_id, COUNT(r.id) FILTER (WHERE r.is_active = TRUE) AS total_rooms
              FROM room_types rt LEFT JOIN rooms r ON r.room_type_id = rt.id GROUP BY rt.homestay_id
            ), bk AS (
              SELECT b.homestay_id, COUNT(*) FILTER (WHERE b.status = 'COMPLETED') AS completed_bookings,
                COUNT(*) FILTER (WHERE b.status = 'CANCELLED') AS cancelled_bookings,
                COALESCE(SUM(b.room_revenue) FILTER (WHERE b.status = 'COMPLETED'), 0) AS room_revenue,
                COALESCE(SUM(b.experience_revenue) FILTER (WHERE b.status = 'COMPLETED'), 0) AS experience_revenue,
                COALESCE(SUM(b.room_revenue + b.experience_revenue) FILTER (WHERE b.status = 'COMPLETED'), 0) AS gmv
              FROM bookings b WHERE b.is_demo = FALSE AND b.check_in BETWEEN :fromDate AND :toDate GROUP BY b.homestay_id
            )
            SELECT h.id, h.name, h.slug, z.code::TEXT AS zone_code, COALESCE(rc.total_rooms, 0) AS total_rooms,
              COALESCE(bk.completed_bookings, 0) AS completed_bookings, COALESCE(bk.cancelled_bookings, 0) AS cancelled_bookings,
              COALESCE(bk.room_revenue, 0) AS room_revenue, COALESCE(bk.experience_revenue, 0) AS experience_revenue,
              COALESCE(bk.gmv, 0) AS gmv, h.avg_rating, h.review_count
            FROM homestays h
            JOIN zones z ON z.id = h.zone_id
            LEFT JOIN room_cnt rc ON rc.homestay_id = h.id
            LEFT JOIN bk ON bk.homestay_id = h.id
            WHERE h.approval_status = 'APPROVED' AND (:zoneCode IS NULL OR z.code::TEXT = :zoneCode)
            ORDER BY COALESCE(bk.gmv, 0) DESC, h.id ASC
            """,
            p(from, to, zone),
            (rs, i) ->
                new HomestayDrilldownItem(
                    rs.getLong("id"),
                    rs.getString("name"),
                    rs.getString("slug"),
                    rs.getString("zone_code"),
                    rs.getInt("total_rooms"),
                    rs.getLong("completed_bookings"),
                    rs.getLong("cancelled_bookings"),
                    rs.getBigDecimal("room_revenue"),
                    rs.getBigDecimal("experience_revenue"),
                    rs.getBigDecimal("gmv"),
                    rs.getDouble("avg_rating"),
                    rs.getInt("review_count")
                )
        );
    }

    /** Phễu hành vi tính trên phạm vi toàn sàn (không lọc zoneCode để tránh mất phiên chưa có booking_id). */
    public Map<String, long[]> queryFunnelCounts(
        LocalDate from,
        LocalDate to,
        String utm,
        String device
    ) {
        Map<String, long[]> map = new HashMap<>();
        String sql =
            "SELECT te.event_name, COUNT(*) AS event_count, COUNT(DISTINCT te.session_id) AS unique_sessions " +
            TE_FROM +
            "  AND (:utmSource IS NULL OR " +
            normUtm("te.utm_source") +
            " = :utmSource)\n" +
            TE_DEV +
            "GROUP BY te.event_name";
        jdbc.query(sql, p(from, to, null, utm, device), rs -> {
            map.put(rs.getString("event_name"), new long[] {
                rs.getLong("event_count"),
                rs.getLong("unique_sessions"),
            });
        });
        return map;
    }

    /** Phân bổ nguồn UTM toàn sàn để tử số (purchases) và mẫu số (unique_sessions) đồng nhất phạm vi. */
    public List<TrafficAttributionItem> queryTrafficBySource(
        LocalDate from,
        LocalDate to,
        String device
    ) {
        String teUtm = normUtm("te.utm_source");
        String bkUtm = normUtm("COALESCE(NULLIF(TRIM(b.utm_source), ''), tb.utm_source)");
        String sql =
            "WITH ev_src AS (\n" +
            "  SELECT " +
            teUtm +
            " AS utm_source,\n" +
            "    COUNT(DISTINCT te.session_id) AS unique_sessions,\n" +
            "    COUNT(*) FILTER (WHERE te.event_name = 'page_view') AS page_views\n" +
            TE_FROM +
            TE_DEV +
            "  GROUP BY " +
            teUtm +
            "\n),\n" +
            TE_BUY_DEDUP +
            ",\nbk_src AS (\n" +
            "  SELECT " +
            bkUtm +
            " AS utm_source,\n" +
            "    COUNT(b.id) AS purchases,\n" +
            "    COALESCE(SUM(b.room_revenue + b.experience_revenue), 0) AS attributed_gmv\n" +
            "  FROM bookings b\n" +
            "  LEFT JOIN te_buy tb ON tb.booking_id = b.id\n" +
            "  WHERE b.is_demo = FALSE AND b.status IN ('CONFIRMED', 'COMPLETED')\n" +
            "    AND DATE(b.created_at) BETWEEN :fromDate AND :toDate\n" +
            "    AND (:deviceType IS NULL OR COALESCE(NULLIF(TRIM(b.device_type), ''), tb.device_type::TEXT) = :deviceType)\n" +
            "  GROUP BY " +
            bkUtm +
            "\n)\n" +
            "SELECT COALESCE(ev.utm_source, bk.utm_source) AS utm_source,\n" +
            "  COALESCE(ev.unique_sessions, 0) AS unique_sessions,\n" +
            "  COALESCE(ev.page_views, 0) AS page_views,\n" +
            "  COALESCE(bk.purchases, 0) AS purchases,\n" +
            "  COALESCE(bk.attributed_gmv, 0) AS attributed_gmv\n" +
            "FROM ev_src ev\n" +
            "FULL OUTER JOIN bk_src bk ON bk.utm_source = ev.utm_source\n" +
            "ORDER BY purchases DESC, attributed_gmv DESC, unique_sessions DESC";
        return jdbc.query(sql, p(from, to, null, null, device), (rs, i) -> {
            long sessions = rs.getLong("unique_sessions"),
                pv = rs.getLong("page_views"),
                pur = rs.getLong("purchases");
            return new TrafficAttributionItem(
                rs.getString("utm_source"),
                sessions,
                pv,
                pur,
                sessions > 0 ? round2((pur * 100.0) / sessions) : 0.0,
                rs.getBigDecimal("attributed_gmv")
            );
        });
    }

    /** Phân rã theo utm_campaign toàn sàn (tách 2 CTE ev_camp / bk_camp để tránh fan-out và lệch mẫu số). */
    public List<CampaignAttributionItem> queryTrafficByCampaign(
        LocalDate from,
        LocalDate to,
        String device
    ) {
        String teCamp = "COALESCE(NULLIF(TRIM(te.utm_campaign), ''), 'organic')";
        String bkCamp = "COALESCE(NULLIF(TRIM(b.utm_campaign), ''), NULLIF(TRIM(tb.utm_campaign), ''), 'organic')";
        String sql =
            "WITH ev_camp AS (\n" +
            "  SELECT " +
            teCamp +
            " AS utm_campaign,\n" +
            "    COUNT(DISTINCT te.session_id) AS unique_sessions,\n" +
            "    COUNT(*) FILTER (WHERE te.event_name = 'page_view') AS page_views\n" +
            TE_FROM +
            TE_DEV +
            "  GROUP BY " +
            teCamp +
            "\n),\n" +
            TE_BUY_DEDUP +
            ",\nbk_camp AS (\n" +
            "  SELECT " +
            bkCamp +
            " AS utm_campaign,\n" +
            "    COUNT(b.id) AS purchases\n" +
            "  FROM bookings b\n" +
            "  LEFT JOIN te_buy tb ON tb.booking_id = b.id\n" +
            "  WHERE b.is_demo = FALSE AND b.status IN ('CONFIRMED', 'COMPLETED')\n" +
            "    AND DATE(b.created_at) BETWEEN :fromDate AND :toDate\n" +
            "    AND (:deviceType IS NULL OR COALESCE(NULLIF(TRIM(b.device_type), ''), tb.device_type::TEXT) = :deviceType)\n" +
            "  GROUP BY " +
            bkCamp +
            "\n)\n" +
            "SELECT COALESCE(ev.utm_campaign, bk.utm_campaign) AS utm_campaign,\n" +
            "  COALESCE(ev.unique_sessions, 0) AS unique_sessions,\n" +
            "  COALESCE(ev.page_views, 0) AS page_views,\n" +
            "  COALESCE(bk.purchases, 0) AS purchases\n" +
            "FROM ev_camp ev\n" +
            "FULL OUTER JOIN bk_camp bk ON bk.utm_campaign = ev.utm_campaign\n" +
            "ORDER BY purchases DESC, unique_sessions DESC, page_views DESC, utm_campaign ASC";
        return jdbc.query(sql, p(from, to, null, null, device), (rs, i) -> {
            long sessions = rs.getLong("unique_sessions"),
                pv = rs.getLong("page_views"),
                pur = rs.getLong("purchases");
            return new CampaignAttributionItem(
                rs.getString("utm_campaign"),
                sessions,
                pv,
                pur,
                sessions > 0 ? round2((pur * 100.0) / sessions) : 0.0
            );
        });
    }

    public List<DeviceBreakdownItem> queryDeviceBreakdown(
        LocalDate from,
        LocalDate to,
        String utm
    ) {
        String sql =
            "SELECT te.device_type::TEXT AS device_type,\n" +
            "  COUNT(*) AS event_count,\n" +
            "  COUNT(DISTINCT te.session_id) AS unique_sessions,\n" +
            "  COUNT(DISTINCT te.session_id) FILTER (WHERE te.event_name = 'booking_confirmed') AS purchases\n" +
            TE_FROM +
            "  AND (:utmSource IS NULL OR " +
            normUtm("te.utm_source") +
            " = :utmSource)\n" +
            "GROUP BY te.device_type ORDER BY unique_sessions DESC";
        return jdbc.query(sql, p(from, to, null, utm, null), (rs, i) ->
            new DeviceBreakdownItem(
                rs.getString("device_type"),
                rs.getLong("event_count"),
                rs.getLong("unique_sessions"),
                rs.getLong("purchases")
            )
        );
    }

    public long countTotalSecurityAlerts(LocalDate from, LocalDate to) {
        Long n = jdbc.queryForObject(
            "SELECT COALESCE(SUM(alert_count), 0) FROM vw_dashboard_security_monitor " +
                "WHERE log_date BETWEEN :fromDate AND :toDate",
            p(from, to, null),
            Long.class
        );
        return n != null ? n : 0L;
    }

    public List<SecurityTypeSummary> querySecurityByType(LocalDate from, LocalDate to, long totalAlerts) {
        return jdbc.query(
            """
            SELECT event_type::TEXT AS event_type, COALESCE(SUM(alert_count), 0) AS alert_count FROM vw_dashboard_security_monitor
            WHERE log_date BETWEEN :fromDate AND :toDate GROUP BY event_type ORDER BY alert_count DESC """,
            p(from, to, null),
            (rs, i) -> {
                long cnt = rs.getLong("alert_count");
                return new SecurityTypeSummary(
                    rs.getString("event_type"),
                    cnt,
                    totalAlerts > 0 ? round2((cnt * 100.0) / totalAlerts) : 0.0
                );
            }
        );
    }

    public List<SecurityDailyPoint> querySecurityDailySeries(LocalDate from, LocalDate to, String eventType) {
        return jdbc.query(
            """
            SELECT log_date, event_type::TEXT AS event_type, alert_count FROM vw_dashboard_security_monitor
            WHERE log_date BETWEEN :fromDate AND :toDate AND (:eventType IS NULL OR event_type::TEXT = :eventType)
            ORDER BY log_date ASC, event_type ASC """,
            p(from, to, null).addValue("eventType", eventType, VARCHAR),
            (rs, i) ->
                new SecurityDailyPoint(
                    rs.getDate("log_date").toLocalDate(),
                    rs.getString("event_type"),
                    rs.getLong("alert_count")
                )
        );
    }

    public List<SecurityLogItem> queryRecentSecurityLogs(
        LocalDate from,
        LocalDate to,
        String eventType,
        int limit
    ) {
        return jdbc.query(
            """
            SELECT id, event_type::TEXT AS event_type, user_id, role_snapshot, ip_address, target_resource, detail, created_at
            FROM security_logs
            WHERE DATE(created_at) BETWEEN :fromDate AND :toDate AND (:eventType IS NULL OR event_type::TEXT = :eventType)
            ORDER BY created_at DESC, id DESC LIMIT :limit
            """,
            p(from, to, null).addValue("eventType", eventType, VARCHAR).addValue("limit", limit),
            (rs, i) -> {
                long uid = rs.getLong("user_id");
                Long userId = rs.wasNull() ? null : uid;
                Timestamp ts = rs.getTimestamp("created_at");
                return new SecurityLogItem(
                    rs.getLong("id"),
                    rs.getString("event_type"),
                    userId,
                    rs.getString("role_snapshot"),
                    rs.getString("ip_address"),
                    rs.getString("target_resource"),
                    rs.getString("detail"),
                    ts != null ? ts.toLocalDateTime() : null
                );
            }
        );
    }

    /** Thống nhất trục ngày giao dịch thanh toán và chỉ tính giao dịch đã chốt trạng thái (loại trừ PENDING đang giữ chỗ 15p). */
    public long[] queryPaymentErrorCounts(LocalDate from, LocalDate to) {
        Map<String, Object> row = jdbc.queryForMap(
            """
            SELECT COUNT(*) FILTER (WHERE p.status = 'FAILED' OR p.hmac_verified = FALSE) AS failed_cnt,
                   COUNT(*) AS total_cnt
            FROM payments p JOIN bookings b ON b.id = p.booking_id
            WHERE b.is_demo = FALSE
              AND p.status IN ('PAID', 'REFUNDED', 'FAILED')
              AND DATE(COALESCE(p.paid_at, p.webhook_timestamp, b.created_at)) BETWEEN :fromDate AND :toDate
            """,
            p(from, to, null)
        );
        return new long[] {
            ((Number) row.get("failed_cnt")).longValue(),
            ((Number) row.get("total_cnt")).longValue(),
        };
    }

    public List<PaymentErrorDailyPoint> queryPaymentErrorDaily(LocalDate from, LocalDate to) {
        return jdbc.query(
            """
            SELECT DATE(COALESCE(p.paid_at, p.webhook_timestamp, b.created_at)) AS metric_date,
                   COUNT(*) FILTER (WHERE p.status = 'FAILED' OR p.hmac_verified = FALSE) AS failed_cnt,
                   COUNT(*) AS total_cnt
            FROM payments p JOIN bookings b ON b.id = p.booking_id
            WHERE b.is_demo = FALSE
              AND p.status IN ('PAID', 'REFUNDED', 'FAILED')
              AND DATE(COALESCE(p.paid_at, p.webhook_timestamp, b.created_at)) BETWEEN :fromDate AND :toDate
            GROUP BY 1 ORDER BY 1 ASC
            """,
            p(from, to, null),
            (rs, i) -> {
                long failed = rs.getLong("failed_cnt");
                long total = rs.getLong("total_cnt");
                return new PaymentErrorDailyPoint(
                    rs.getDate("metric_date").toLocalDate(),
                    failed,
                    total,
                    total > 0 ? round2((failed * 100.0) / total) : 0.0
                );
            }
        );
    }

    public long countSuspiciousAccounts(LocalDate from, LocalDate to) {
        Long n = jdbc.queryForObject(
            """
            SELECT COUNT(*) FROM (
                SELECT u.id
                FROM bookings b JOIN users u ON u.id = b.user_id
                WHERE b.is_demo = FALSE AND b.status = 'CANCELLED'
                  AND DATE(COALESCE(b.cancelled_at, b.created_at)) BETWEEN :fromDate AND :toDate
                GROUP BY u.id
                HAVING COUNT(b.id) >= 2
            ) t
            """,
            p(from, to, null),
            Long.class
        );
        return n != null ? n : 0L;
    }

    public List<SuspiciousAccountItem> querySuspiciousAccounts(LocalDate from, LocalDate to) {
        return jdbc.query(
            """
            SELECT u.id AS user_id, u.full_name, u.email, COUNT(b.id) AS cancelled_cnt
            FROM bookings b JOIN users u ON u.id = b.user_id
            WHERE b.is_demo = FALSE AND b.status = 'CANCELLED'
              AND DATE(COALESCE(b.cancelled_at, b.created_at)) BETWEEN :fromDate AND :toDate
            GROUP BY u.id, u.full_name, u.email
            HAVING COUNT(b.id) >= 2
            ORDER BY cancelled_cnt DESC, u.id ASC LIMIT 20
            """,
            p(from, to, null),
            (rs, i) -> {
                long cnt = rs.getLong("cancelled_cnt");
                return new SuspiciousAccountItem(
                    rs.getLong("user_id"),
                    rs.getString("full_name"),
                    rs.getString("email"),
                    cnt,
                    cnt >= 4 ? "CRITICAL" : "WARNING"
                );
            }
        );
    }

    public long countSuspiciousSessions(LocalDate from, LocalDate to) {
        Long n = jdbc.queryForObject(
            """
            SELECT COUNT(*) FROM (
                SELECT session_id
                FROM tracking_events
                WHERE is_demo = FALSE AND DATE(event_time) BETWEEN :fromDate AND :toDate
                GROUP BY session_id
                HAVING COUNT(*) >= 20 AND COUNT(*) FILTER (WHERE event_name = 'booking_confirmed') = 0
            ) t
            """,
            p(from, to, null),
            Long.class
        );
        return n != null ? n : 0L;
    }

    public List<SuspiciousSessionItem> querySuspiciousSessions(LocalDate from, LocalDate to) {
        return jdbc.query(
            """
            SELECT session_id,
                   COALESCE(MAX(utm_source), 'direct') AS utm_source,
                   MAX(device_type::TEXT) AS device_type,
                   COUNT(*) AS ev_cnt
            FROM tracking_events
            WHERE is_demo = FALSE AND DATE(event_time) BETWEEN :fromDate AND :toDate
            GROUP BY session_id
            HAVING COUNT(*) >= 20 AND COUNT(*) FILTER (WHERE event_name = 'booking_confirmed') = 0
            ORDER BY ev_cnt DESC LIMIT 20
            """,
            p(from, to, null),
            (rs, i) -> {
                long cnt = rs.getLong("ev_cnt");
                return new SuspiciousSessionItem(
                    rs.getString("session_id"),
                    rs.getString("utm_source"),
                    rs.getString("device_type"),
                    cnt,
                    cnt >= 50 ? "CRITICAL" : "WARNING"
                );
            }
        );
    }

    public boolean existsBookingConfirmedEvent(Long bookingId) {
        Integer n = jdbc.queryForObject(
            "SELECT COUNT(*) FROM tracking_events WHERE booking_id = :bookingId AND event_name = 'booking_confirmed'",
            new MapSqlParameterSource("bookingId", bookingId),
            Integer.class
        );
        return n != null && n > 0;
    }

    public long countRecentSessionEvents(String sessionId, int minutes) {
        Long n = jdbc.queryForObject(
            "SELECT COUNT(*) FROM tracking_events WHERE session_id = :sessionId AND event_time >= NOW() - (INTERVAL '1 minute' * :minutes)",
            new MapSqlParameterSource().addValue("sessionId", sessionId).addValue("minutes", minutes),
            Long.class
        );
        return n != null ? n : 0L;
    }

    public boolean existsRecentBookingSpamLog(String sessionId, int minutes) {
        Boolean exists = jdbc.queryForObject(
            """
            SELECT EXISTS (
                SELECT 1 FROM security_logs
                WHERE event_type = 'BOOKING_SPAM'
                  AND target_resource = '/api/v1/public/tracking/events'
                  AND created_at >= NOW() - (INTERVAL '1 minute' * :minutes)
                  AND detail LIKE :prefix
            )
            """,
            new MapSqlParameterSource()
                .addValue("minutes", minutes)
                .addValue("prefix", "Phiên " + sessionId + " %"),
            Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }

    public boolean incrementAffiliateClick(String code) {
        return (
            jdbc.update(
                "UPDATE affiliates SET click_count = click_count + 1 WHERE LOWER(code) = LOWER(:code)",
                new MapSqlParameterSource("code", code)
            ) > 0
        );
    }

    public List<AffiliateReportItem> queryAffiliateReport() {
        return jdbc.query(
            """
            SELECT a.id, a.code, a.channel, a.click_count,
                   COUNT(b.id) FILTER (WHERE b.status IN ('CONFIRMED', 'COMPLETED') AND b.is_demo = FALSE) AS completed_bookings,
                   COALESCE(SUM(b.room_revenue + b.experience_revenue) FILTER (WHERE b.status IN ('CONFIRMED', 'COMPLETED') AND b.is_demo = FALSE), 0) AS total_gmv
            FROM affiliates a
            LEFT JOIN bookings b ON b.affiliate_id = a.id
            GROUP BY a.id, a.code, a.channel, a.click_count
            ORDER BY total_gmv DESC, a.click_count DESC, a.id ASC
            """,
            (rs, i) -> {
                long clicks = rs.getLong("click_count");
                long bookings = rs.getLong("completed_bookings");
                return new AffiliateReportItem(
                    rs.getLong("id"),
                    rs.getString("code"),
                    rs.getString("channel"),
                    clicks,
                    bookings,
                    clicks > 0 ? round2((bookings * 100.0) / clicks) : 0.0,
                    bd(rs.getBigDecimal("total_gmv"))
                );
            }
        );
    }

    public TrackingEventReceipt insertTrackingEvent(
        String sessionId,
        Long userId,
        Long bookingId,
        String eventName,
        String utmSource,
        String utmCampaign,
        String deviceType,
        boolean isDemo
    ) {
        MapSqlParameterSource params = new MapSqlParameterSource()
            .addValue("sessionId", sessionId, VARCHAR)
            .addValue("userId", userId, BIGINT)
            .addValue("bookingId", bookingId, BIGINT)
            .addValue("eventName", eventName, VARCHAR)
            .addValue("utmSource", utmSource, VARCHAR)
            .addValue("utmCampaign", utmCampaign, VARCHAR)
            .addValue("deviceType", deviceType, VARCHAR)
            .addValue("isDemo", isDemo, BOOLEAN);
        return jdbc.queryForObject(
            """
            INSERT INTO tracking_events (session_id, user_id, booking_id, event_name, utm_source, utm_campaign, device_type, event_time, is_demo)
            VALUES (:sessionId, :userId, :bookingId, :eventName, :utmSource, :utmCampaign, CAST(:deviceType AS device_type), NOW(), :isDemo)
            RETURNING id, event_time
            """,
            params,
            (rs, i) -> {
                Timestamp ts = rs.getTimestamp("event_time");
                return new TrackingEventReceipt(
                    rs.getLong("id"),
                    sessionId,
                    eventName,
                    utmSource,
                    deviceType,
                    ts != null ? ts.toLocalDateTime() : LocalDateTime.now()
                );
            }
        );
    }

    public static BigDecimal bd(Object val) {
        if (val == null) return BigDecimal.ZERO;
        return val instanceof BigDecimal b ? b : new BigDecimal(val.toString());
    }

    public static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }
}
