package com.angiangstay.module.analytics.repository;

import com.angiangstay.module.analytics.dto.AnalyticsDtos.DeviceBreakdownItem;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.EscrowSummary;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.HomestayDrilldownItem;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.SecurityDailyPoint;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.SecurityLogItem;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.SecurityTypeSummary;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.TrackingEventReceipt;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.TrafficAttributionItem;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.ZoneSummaryItem;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Truy vấn trực tiếp 05 Analytical Views (V3/V4) & bảng hành vi/an toàn trên PostgreSQL 16.
 * Mọi truy vấn BI đều đảm bảo loại trừ dữ liệu Demo (is_demo = FALSE).
 */
@Repository
@RequiredArgsConstructor
public class AnalyticsRepository {

    private final NamedParameterJdbcTemplate jdbc;

    public int countAvailableRooms(String zoneCode) {
        String sql = """
                SELECT COALESCE(SUM(total_rooms), 0)
                FROM vw_dashboard_zone_summary
                WHERE (:zoneCode IS NULL OR zone_code::TEXT = :zoneCode)
                """;
        MapSqlParameterSource params = new MapSqlParameterSource().addValue("zoneCode", zoneCode, Types.VARCHAR);
        Integer count = jdbc.queryForObject(sql, params, Integer.class);
        return count != null ? count : 0;
    }

    public Map<String, Object> queryOccupancyAggregates(LocalDate fromDate, LocalDate toDate, String zoneCode) {
        String sql = """
                SELECT
                    COALESCE(SUM(occupied_room_nights), 0) AS occupied_room_nights,
                    COALESCE(SUM(room_revenue), 0)         AS room_revenue
                FROM vw_dashboard_daily_occupancy_revpar
                WHERE stay_date BETWEEN :fromDate AND :toDate
                  AND (:zoneCode IS NULL OR zone_code::TEXT = :zoneCode)
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("fromDate", fromDate)
                .addValue("toDate", toDate)
                .addValue("zoneCode", zoneCode, Types.VARCHAR);
        return jdbc.queryForMap(sql, params);
    }

    public Map<String, Object> queryEscrowAndBookingAggregates(LocalDate fromDate, LocalDate toDate, String zoneCode) {
        String sql = """
                SELECT
                    COUNT(*) FILTER (WHERE booking_status = 'COMPLETED')                                  AS completed_bookings,
                    COUNT(*) FILTER (WHERE booking_status = 'CANCELLED')                                  AS cancelled_bookings,
                    COUNT(*) FILTER (WHERE booking_status = 'EXPIRED')                                    AS expired_bookings,
                    COALESCE(AVG(lead_time_days) FILTER (WHERE booking_status = 'COMPLETED'), 0)          AS avg_lead_time_days,
                    COALESCE(SUM(room_revenue) FILTER (WHERE booking_status = 'COMPLETED'), 0)            AS completed_room_revenue,
                    COALESCE(SUM(experience_revenue) FILTER (WHERE booking_status = 'COMPLETED'), 0)      AS completed_exp_revenue,
                    COALESCE(SUM(gmv) FILTER (WHERE booking_status = 'COMPLETED'), 0)                     AS gmv,
                    COALESCE(SUM(total_amount) FILTER (WHERE booking_status IN ('COMPLETED','CANCELLED')), 0) AS total_collected,
                    COALESCE(SUM(refund_amount) FILTER (WHERE booking_status IN ('COMPLETED','CANCELLED')), 0) AS total_refunded,
                    COALESCE(SUM(host_85_amount) FILTER (WHERE booking_status IN ('COMPLETED','CANCELLED')), 0) AS host_85_total,
                    COALESCE(SUM(platform_15_fee) FILTER (WHERE booking_status IN ('COMPLETED','CANCELLED')), 0) AS platform_15_total,
                    COALESCE(SUM(experience_margin) FILTER (WHERE booking_status IN ('COMPLETED','CANCELLED')), 0) AS exp_margin_total,
                    COALESCE(SUM(voucher_cost) FILTER (WHERE booking_status = 'COMPLETED'), 0)            AS voucher_cost_total,
                    COALESCE(SUM(partner_cost) FILTER (WHERE booking_status IN ('COMPLETED','CANCELLED')), 0) AS partner_cost_total,
                    COALESCE(SUM(platform_net_revenue) FILTER (WHERE booking_status IN ('COMPLETED','CANCELLED')), 0) AS platform_net_revenue,
                    COALESCE(MAX(ABS(escrow_balance_diff)) FILTER (WHERE booking_status IN ('COMPLETED','CANCELLED')), 0) AS max_escrow_diff
                FROM vw_dashboard_escrow_financials
                WHERE check_in BETWEEN :fromDate AND :toDate
                  AND (:zoneCode IS NULL OR zone_code::TEXT = :zoneCode)
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("fromDate", fromDate)
                .addValue("toDate", toDate)
                .addValue("zoneCode", zoneCode, Types.VARCHAR);
        return jdbc.queryForMap(sql, params);
    }

    public EscrowSummary mapEscrow(Map<String, Object> row) {
        return new EscrowSummary(
                bd(row.get("total_collected")),
                bd(row.get("total_refunded")),
                bd(row.get("host_85_total")),
                bd(row.get("platform_15_total")),
                bd(row.get("exp_margin_total")),
                bd(row.get("voucher_cost_total")),
                bd(row.get("partner_cost_total")),
                bd(row.get("platform_net_revenue")),
                bd(row.get("max_escrow_diff"))
        );
    }

    public List<Map<String, Object>> queryDailyOccupancyRevpar(LocalDate fromDate, LocalDate toDate, String zoneCode) {
        String sql = """
                WITH calendar AS (
                    SELECT generate_series(:fromDate::DATE, :toDate::DATE, INTERVAL '1 day')::DATE AS stay_date
                ),
                daily AS (
                    SELECT
                        stay_date,
                        COALESCE(SUM(occupied_room_nights), 0) AS occupied_room_nights,
                        COALESCE(SUM(room_revenue), 0)         AS room_revenue
                    FROM vw_dashboard_daily_occupancy_revpar
                    WHERE stay_date BETWEEN :fromDate AND :toDate
                      AND (:zoneCode IS NULL OR zone_code::TEXT = :zoneCode)
                    GROUP BY stay_date
                )
                SELECT
                    c.stay_date,
                    COALESCE(d.occupied_room_nights, 0) AS occupied_room_nights,
                    COALESCE(d.room_revenue, 0)         AS room_revenue
                FROM calendar c
                LEFT JOIN daily d ON d.stay_date = c.stay_date
                ORDER BY c.stay_date ASC
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("fromDate", fromDate)
                .addValue("toDate", toDate)
                .addValue("zoneCode", zoneCode, Types.VARCHAR);
        return jdbc.queryForList(sql, params);
    }

    public List<ZoneSummaryItem> queryZoneSummaries(LocalDate fromDate, LocalDate toDate) {
        long days = Math.max(1L, ChronoUnit.DAYS.between(fromDate, toDate) + 1L);
        String sql = """
                WITH occ AS (
                    SELECT
                        zone_code::TEXT                        AS zone_code,
                        COALESCE(SUM(occupied_room_nights), 0) AS occupied_room_nights,
                        COALESCE(SUM(room_revenue), 0)         AS occ_room_revenue
                    FROM vw_dashboard_daily_occupancy_revpar
                    WHERE stay_date BETWEEN :fromDate AND :toDate
                    GROUP BY zone_code
                ),
                bk AS (
                    SELECT
                        zone_code::TEXT AS zone_code,
                        COUNT(*) FILTER (WHERE booking_status = 'COMPLETED')                              AS completed_bookings,
                        COUNT(*) FILTER (WHERE booking_status = 'CANCELLED')                              AS cancelled_bookings,
                        COALESCE(SUM(room_revenue) FILTER (WHERE booking_status = 'COMPLETED'), 0)        AS completed_room_revenue,
                        COALESCE(SUM(experience_revenue) FILTER (WHERE booking_status = 'COMPLETED'), 0)  AS completed_experience_revenue,
                        COALESCE(SUM(gmv) FILTER (WHERE booking_status = 'COMPLETED'), 0)                 AS gmv
                    FROM vw_dashboard_escrow_financials
                    WHERE check_in BETWEEN :fromDate AND :toDate
                    GROUP BY zone_code
                ),
                rt AS (
                    SELECT
                        z.code::TEXT AS zone_code,
                        COALESCE(ROUND(AVG(h.avg_rating)::NUMERIC, 2), 0) AS avg_rating
                    FROM zones z
                    LEFT JOIN homestays h ON h.zone_id = z.id AND h.approval_status = 'APPROVED'
                    GROUP BY z.code
                )
                SELECT
                    v.zone_code::TEXT AS zone_code,
                    v.zone_name,
                    v.center_lat,
                    v.center_lng,
                    v.total_homestays,
                    v.total_rooms,
                    COALESCE(bk.completed_bookings, 0)           AS completed_bookings,
                    COALESCE(bk.cancelled_bookings, 0)           AS cancelled_bookings,
                    COALESCE(occ.occupied_room_nights, 0)        AS occupied_room_nights,
                    COALESCE(occ.occ_room_revenue, 0)            AS occ_room_revenue,
                    COALESCE(bk.completed_room_revenue, 0)       AS completed_room_revenue,
                    COALESCE(bk.completed_experience_revenue, 0) AS completed_experience_revenue,
                    COALESCE(bk.gmv, 0)                          AS gmv,
                    COALESCE(rt.avg_rating, 0)                   AS avg_rating
                FROM vw_dashboard_zone_summary v
                LEFT JOIN occ ON occ.zone_code = v.zone_code::TEXT
                LEFT JOIN bk  ON bk.zone_code  = v.zone_code::TEXT
                LEFT JOIN rt  ON rt.zone_code  = v.zone_code::TEXT
                ORDER BY COALESCE(bk.gmv, 0) DESC, v.zone_code ASC
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("fromDate", fromDate)
                .addValue("toDate", toDate);

        return jdbc.query(sql, params, (rs, rowNum) -> {
            int totalRooms = rs.getInt("total_rooms");
            long occupiedNights = rs.getLong("occupied_room_nights");
            long availableNights = Math.max(1L, totalRooms * days);
            double occPct = round2(occupiedNights * 100.0 / availableNights);
            BigDecimal occRoomRev = rs.getBigDecimal("occ_room_revenue");
            BigDecimal revpar = occRoomRev.divide(BigDecimal.valueOf(availableNights), 0, RoundingMode.HALF_UP);
            return new ZoneSummaryItem(
                    rs.getString("zone_code"),
                    rs.getString("zone_name"),
                    rs.getDouble("center_lat"),
                    rs.getDouble("center_lng"),
                    rs.getInt("total_homestays"),
                    totalRooms,
                    rs.getLong("completed_bookings"),
                    rs.getLong("cancelled_bookings"),
                    occupiedNights,
                    occPct,
                    rs.getBigDecimal("completed_room_revenue"),
                    rs.getBigDecimal("completed_experience_revenue"),
                    rs.getBigDecimal("gmv"),
                    revpar,
                    rs.getDouble("avg_rating")
            );
        });
    }

    public List<HomestayDrilldownItem> queryHomestaysByZone(String zoneCode, LocalDate fromDate, LocalDate toDate) {
        String sql = """
                WITH room_cnt AS (
                    SELECT rt.homestay_id, COUNT(r.id) FILTER (WHERE r.is_active = TRUE) AS total_rooms
                    FROM room_types rt
                    LEFT JOIN rooms r ON r.room_type_id = rt.id
                    GROUP BY rt.homestay_id
                ),
                bk AS (
                    SELECT
                        b.homestay_id,
                        COUNT(*) FILTER (WHERE b.status = 'COMPLETED')                                            AS completed_bookings,
                        COUNT(*) FILTER (WHERE b.status = 'CANCELLED')                                            AS cancelled_bookings,
                        COALESCE(SUM(b.room_revenue) FILTER (WHERE b.status = 'COMPLETED'), 0)                    AS room_revenue,
                        COALESCE(SUM(b.experience_revenue) FILTER (WHERE b.status = 'COMPLETED'), 0)              AS experience_revenue,
                        COALESCE(SUM(b.room_revenue + b.experience_revenue) FILTER (WHERE b.status = 'COMPLETED'), 0) AS gmv
                    FROM bookings b
                    WHERE b.is_demo = FALSE
                      AND b.check_in BETWEEN :fromDate AND :toDate
                    GROUP BY b.homestay_id
                )
                SELECT
                    h.id,
                    h.name,
                    h.slug,
                    z.code::TEXT AS zone_code,
                    COALESCE(rc.total_rooms, 0)        AS total_rooms,
                    COALESCE(bk.completed_bookings, 0) AS completed_bookings,
                    COALESCE(bk.cancelled_bookings, 0) AS cancelled_bookings,
                    COALESCE(bk.room_revenue, 0)       AS room_revenue,
                    COALESCE(bk.experience_revenue, 0) AS experience_revenue,
                    COALESCE(bk.gmv, 0)                AS gmv,
                    h.avg_rating,
                    h.review_count
                FROM homestays h
                JOIN zones z ON z.id = h.zone_id
                LEFT JOIN room_cnt rc ON rc.homestay_id = h.id
                LEFT JOIN bk ON bk.homestay_id = h.id
                WHERE h.approval_status = 'APPROVED'
                  AND (:zoneCode IS NULL OR z.code::TEXT = :zoneCode)
                ORDER BY COALESCE(bk.gmv, 0) DESC, h.id ASC
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("zoneCode", zoneCode, Types.VARCHAR)
                .addValue("fromDate", fromDate)
                .addValue("toDate", toDate);

        return jdbc.query(sql, params, (rs, rowNum) -> new HomestayDrilldownItem(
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
        ));
    }

    public Map<String, long[]> queryFunnelCounts(
            LocalDate fromDate, LocalDate toDate, String zoneCode, String utmSource, String deviceType
    ) {
        String sql = """
                SELECT
                    event_name,
                    COALESCE(SUM(event_count), 0)     AS event_count,
                    COALESCE(SUM(unique_sessions), 0) AS unique_sessions
                FROM vw_dashboard_conversion_funnel
                WHERE event_date BETWEEN :fromDate AND :toDate
                  AND (:zoneCode IS NULL OR zone_code = :zoneCode)
                  AND (:utmSource IS NULL OR utm_source = :utmSource)
                  AND (:deviceType IS NULL OR device_type::TEXT = :deviceType)
                GROUP BY event_name
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("fromDate", fromDate)
                .addValue("toDate", toDate)
                .addValue("zoneCode", zoneCode, Types.VARCHAR)
                .addValue("utmSource", utmSource, Types.VARCHAR)
                .addValue("deviceType", deviceType, Types.VARCHAR);

        Map<String, long[]> map = new HashMap<>();
        jdbc.query(sql, params, rs -> {
            map.put(rs.getString("event_name"), new long[]{
                    rs.getLong("event_count"),
                    rs.getLong("unique_sessions")
            });
        });
        return map;
    }

    public List<TrafficAttributionItem> queryTrafficBySource(
            LocalDate fromDate, LocalDate toDate, String zoneCode, String deviceType
    ) {
        String sql = """
                WITH ev AS (
                    SELECT
                        utm_source,
                        COALESCE(SUM(unique_sessions) FILTER (WHERE event_name = 'page_view'), 0)          AS page_views,
                        COALESCE(SUM(unique_sessions) FILTER (WHERE event_name = 'booking_confirmed'), 0)  AS purchases,
                        COALESCE(SUM(unique_sessions), 0)                                                  AS total_sessions
                    FROM vw_dashboard_conversion_funnel
                    WHERE event_date BETWEEN :fromDate AND :toDate
                      AND (:zoneCode IS NULL OR zone_code = :zoneCode)
                      AND (:deviceType IS NULL OR device_type::TEXT = :deviceType)
                    GROUP BY utm_source
                ),
                gmv_src AS (
                    SELECT
                        COALESCE(te.utm_source, 'direct') AS utm_source,
                        COALESCE(SUM(b.room_revenue + b.experience_revenue), 0) AS attributed_gmv
                    FROM tracking_events te
                    JOIN bookings b  ON b.id = te.booking_id
                    JOIN homestays h ON h.id = b.homestay_id
                    JOIN zones z     ON z.id = h.zone_id
                    WHERE te.is_demo = FALSE
                      AND b.is_demo = FALSE
                      AND te.event_name = 'booking_confirmed'
                      AND DATE(te.event_time) BETWEEN :fromDate AND :toDate
                      AND (:zoneCode IS NULL OR z.code::TEXT = :zoneCode)
                      AND (:deviceType IS NULL OR te.device_type::TEXT = :deviceType)
                    GROUP BY COALESCE(te.utm_source, 'direct')
                )
                SELECT
                    ev.utm_source,
                    ev.page_views,
                    ev.purchases,
                    COALESCE(g.attributed_gmv, 0) AS attributed_gmv
                FROM ev
                LEFT JOIN gmv_src g ON g.utm_source = ev.utm_source
                ORDER BY ev.purchases DESC, ev.page_views DESC
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("fromDate", fromDate)
                .addValue("toDate", toDate)
                .addValue("zoneCode", zoneCode, Types.VARCHAR)
                .addValue("deviceType", deviceType, Types.VARCHAR);

        return jdbc.query(sql, params, (rs, rowNum) -> {
            long pv = rs.getLong("page_views");
            long pur = rs.getLong("purchases");
            double cr = pv > 0 ? round2(pur * 100.0 / pv) : 0.0;
            return new TrafficAttributionItem(
                    rs.getString("utm_source"),
                    pv,
                    pv,
                    pur,
                    cr,
                    rs.getBigDecimal("attributed_gmv")
            );
        });
    }

    public List<DeviceBreakdownItem> queryDeviceBreakdown(
            LocalDate fromDate, LocalDate toDate, String zoneCode, String utmSource
    ) {
        String sql = """
                SELECT
                    device_type::TEXT AS device_type,
                    COALESCE(SUM(event_count), 0)                                             AS event_count,
                    COALESCE(SUM(unique_sessions) FILTER (WHERE event_name = 'page_view'), 0)         AS unique_sessions,
                    COALESCE(SUM(unique_sessions) FILTER (WHERE event_name = 'booking_confirmed'), 0) AS purchases
                FROM vw_dashboard_conversion_funnel
                WHERE event_date BETWEEN :fromDate AND :toDate
                  AND (:zoneCode IS NULL OR zone_code = :zoneCode)
                  AND (:utmSource IS NULL OR utm_source = :utmSource)
                GROUP BY device_type
                ORDER BY unique_sessions DESC
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("fromDate", fromDate)
                .addValue("toDate", toDate)
                .addValue("zoneCode", zoneCode, Types.VARCHAR)
                .addValue("utmSource", utmSource, Types.VARCHAR);

        return jdbc.query(sql, params, (rs, rowNum) -> new DeviceBreakdownItem(
                rs.getString("device_type"),
                rs.getLong("event_count"),
                rs.getLong("unique_sessions"),
                rs.getLong("purchases")
        ));
    }

    public long countTotalSecurityAlerts(LocalDate fromDate, LocalDate toDate) {
        String sql = """
                SELECT COALESCE(SUM(alert_count), 0)
                FROM vw_dashboard_security_monitor
                WHERE log_date BETWEEN :fromDate AND :toDate
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("fromDate", fromDate)
                .addValue("toDate", toDate);
        Long total = jdbc.queryForObject(sql, params, Long.class);
        return total != null ? total : 0L;
    }

    public List<SecurityTypeSummary> querySecurityByType(LocalDate fromDate, LocalDate toDate, long totalAlerts) {
        String sql = """
                SELECT
                    event_type::TEXT             AS event_type,
                    COALESCE(SUM(alert_count), 0) AS alert_count
                FROM vw_dashboard_security_monitor
                WHERE log_date BETWEEN :fromDate AND :toDate
                GROUP BY event_type
                ORDER BY alert_count DESC
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("fromDate", fromDate)
                .addValue("toDate", toDate);

        return jdbc.query(sql, params, (rs, rowNum) -> {
            long cnt = rs.getLong("alert_count");
            double share = totalAlerts > 0 ? round2(cnt * 100.0 / totalAlerts) : 0.0;
            return new SecurityTypeSummary(rs.getString("event_type"), cnt, share);
        });
    }

    public List<SecurityDailyPoint> querySecurityDailySeries(LocalDate fromDate, LocalDate toDate, String eventType) {
        String sql = """
                SELECT
                    log_date,
                    event_type::TEXT AS event_type,
                    alert_count
                FROM vw_dashboard_security_monitor
                WHERE log_date BETWEEN :fromDate AND :toDate
                  AND (:eventType IS NULL OR event_type::TEXT = :eventType)
                ORDER BY log_date ASC, event_type ASC
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("fromDate", fromDate)
                .addValue("toDate", toDate)
                .addValue("eventType", eventType, Types.VARCHAR);

        return jdbc.query(sql, params, (rs, rowNum) -> new SecurityDailyPoint(
                rs.getDate("log_date").toLocalDate(),
                rs.getString("event_type"),
                rs.getLong("alert_count")
        ));
    }

    public List<SecurityLogItem> queryRecentSecurityLogs(LocalDate fromDate, LocalDate toDate, String eventType, int limit) {
        String sql = """
                SELECT
                    id,
                    event_type::TEXT AS event_type,
                    user_id,
                    role_snapshot,
                    ip_address,
                    target_resource,
                    detail,
                    created_at
                FROM security_logs
                WHERE DATE(created_at) BETWEEN :fromDate AND :toDate
                  AND (:eventType IS NULL OR event_type::TEXT = :eventType)
                ORDER BY created_at DESC, id DESC
                LIMIT :limit
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("fromDate", fromDate)
                .addValue("toDate", toDate)
                .addValue("eventType", eventType, Types.VARCHAR)
                .addValue("limit", limit);

        return jdbc.query(sql, params, (rs, rowNum) -> {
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
        });
    }

    public long[] queryPaymentErrorCounts(LocalDate fromDate, LocalDate toDate) {
        String sql = """
                SELECT
                    COUNT(*) FILTER (WHERE p.status = 'FAILED' OR p.hmac_verified = FALSE) AS failed_cnt,
                    COUNT(*)                                                               AS total_cnt
                FROM payments p
                JOIN bookings b ON b.id = p.booking_id
                WHERE b.is_demo = FALSE
                  AND b.check_in BETWEEN :fromDate AND :toDate
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("fromDate", fromDate)
                .addValue("toDate", toDate);
        Map<String, Object> row = jdbc.queryForMap(sql, params);
        return new long[]{
                ((Number) row.get("failed_cnt")).longValue(),
                ((Number) row.get("total_cnt")).longValue()
        };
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
        String sql = """
                INSERT INTO tracking_events (
                    session_id, user_id, booking_id, event_name,
                    utm_source, utm_campaign, device_type, event_time, is_demo
                )
                VALUES (
                    :sessionId, :userId, :bookingId, :eventName,
                    :utmSource, :utmCampaign, CAST(:deviceType AS device_type), NOW(), :isDemo
                )
                RETURNING id, event_time
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("sessionId", sessionId, Types.VARCHAR)
                .addValue("userId", userId, Types.BIGINT)
                .addValue("bookingId", bookingId, Types.BIGINT)
                .addValue("eventName", eventName, Types.VARCHAR)
                .addValue("utmSource", utmSource, Types.VARCHAR)
                .addValue("utmCampaign", utmCampaign, Types.VARCHAR)
                .addValue("deviceType", deviceType, Types.VARCHAR)
                .addValue("isDemo", isDemo, Types.BOOLEAN);

        return jdbc.queryForObject(sql, params, (rs, rowNum) -> {
            Timestamp ts = rs.getTimestamp("event_time");
            LocalDateTime eventTime = ts != null ? ts.toLocalDateTime() : LocalDateTime.now();
            return new TrackingEventReceipt(
                    rs.getLong("id"),
                    sessionId,
                    eventName,
                    utmSource,
                    deviceType,
                    eventTime
            );
        });
    }

    private static BigDecimal bd(Object val) {
        if (val == null) return BigDecimal.ZERO;
        if (val instanceof BigDecimal b) return b;
        return new BigDecimal(val.toString());
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }
}
