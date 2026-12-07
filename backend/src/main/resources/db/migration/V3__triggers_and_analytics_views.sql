-- ============================================================================
-- V3__triggers_and_analytics_views.sql
-- Bổ sung Trigger toàn vẹn dữ liệu, Hàm Haversine (km) & 05 View cho Dashboard BI
-- Tương thích 100% với V2__init_schema.sql (23 bảng trên nhánh develop)
-- Thuần DDL (KHÔNG chứa mock data)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TRIGGER CHỐNG TRÙNG LỊCH 2 CHIỀU GIỮA BOOKINGS <-> ROOM_LOCKS
--    Khóa mức dòng trên rooms (FOR UPDATE) ngăn race condition giữa đặt Online & khóa thủ công
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_check_booking_vs_room_lock()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status IN ('PENDING_HOLD', 'CONFIRMED', 'COMPLETED') THEN
        PERFORM 1 FROM rooms WHERE id = NEW.room_id FOR UPDATE;

        IF EXISTS (
            SELECT 1
            FROM room_locks rl
            WHERE rl.room_id = NEW.room_id
              AND rl.lock_date >= NEW.check_in
              AND rl.lock_date < NEW.check_out
        ) THEN
            RAISE EXCEPTION 'Phòng (room_id=%) đã bị khóa lịch thủ công trong khoảng ngày % - %',
                NEW.room_id, NEW.check_in, NEW.check_out
                USING ERRCODE = '23P01'; -- exclusion_violation
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_bookings_check_room_lock
    BEFORE INSERT OR UPDATE OF room_id, check_in, check_out, status
    ON bookings
    FOR EACH ROW
    EXECUTE FUNCTION fn_check_booking_vs_room_lock();

CREATE OR REPLACE FUNCTION fn_check_room_lock_vs_booking()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM 1 FROM rooms WHERE id = NEW.room_id FOR UPDATE;

    IF EXISTS (
        SELECT 1
        FROM bookings b
        WHERE b.room_id = NEW.room_id
          AND b.status IN ('PENDING_HOLD', 'CONFIRMED', 'COMPLETED')
          AND NEW.lock_date >= b.check_in
          AND NEW.lock_date < b.check_out
    ) THEN
        RAISE EXCEPTION 'Không thể khóa phòng (room_id=%) ngày % vì đã có đơn đặt phòng',
            NEW.room_id, NEW.lock_date
            USING ERRCODE = '23P01'; -- exclusion_violation
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_room_locks_check_booking
    BEFORE INSERT OR UPDATE OF room_id, lock_date
    ON room_locks
    FOR EACH ROW
    EXECUTE FUNCTION fn_check_room_lock_vs_booking();

-- ----------------------------------------------------------------------------
-- 2. TRIGGER TỰ ĐỘNG ĐỒNG BỘ ĐIỂM ĐÁNH GIÁ TRUNG BÌNH CHO HOMESTAYS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_sync_homestay_rating()
RETURNS TRIGGER AS $$
DECLARE
    v_homestay_id BIGINT;
BEGIN
    v_homestay_id := COALESCE(NEW.homestay_id, OLD.homestay_id);

    UPDATE homestays h
    SET avg_rating   = COALESCE((SELECT ROUND(AVG(r.rating)::NUMERIC, 2) FROM reviews r WHERE r.homestay_id = v_homestay_id), 0.00),
        review_count = (SELECT COUNT(*) FROM reviews r WHERE r.homestay_id = v_homestay_id)
    WHERE h.id = v_homestay_id;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_reviews_sync_homestay_rating
    AFTER INSERT OR UPDATE OR DELETE ON reviews
    FOR EACH ROW
    EXECUTE FUNCTION fn_sync_homestay_rating();

-- ----------------------------------------------------------------------------
-- 3. HÀM TÍNH KHOẢNG CÁCH HAVERSINE (KM) GIỮA 2 TỌA ĐỘ GPS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_haversine_km(
    lat1 DOUBLE PRECISION,
    lng1 DOUBLE PRECISION,
    lat2 DOUBLE PRECISION,
    lng2 DOUBLE PRECISION
) RETURNS DOUBLE PRECISION AS $$
DECLARE
    r CONSTANT DOUBLE PRECISION := 6371.0;
    dlat DOUBLE PRECISION := RADIANS(lat2 - lat1);
    dlng DOUBLE PRECISION := RADIANS(lng2 - lng1);
    a DOUBLE PRECISION;
BEGIN
    a := POWER(SIN(dlat / 2.0), 2)
       + COS(RADIANS(lat1)) * COS(RADIANS(lat2)) * POWER(SIN(dlng / 2.0), 2);
    RETURN ROUND((2.0 * r * ASIN(SQRT(LEAST(1.0, a))))::NUMERIC, 2)::DOUBLE PRECISION;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- ----------------------------------------------------------------------------
-- 4. 05 ANALYTICAL VIEWS CHO DASHBOARD BI (LUÔN LOẠI TRỪ is_demo = TRUE)
-- ----------------------------------------------------------------------------

-- View 1: Công suất phòng (Occupancy Rate) & RevPAR theo stay_date và phân khu
CREATE OR REPLACE VIEW vw_dashboard_daily_occupancy_revpar AS
SELECT
    bn.stay_date,
    z.code                                                  AS zone_code,
    z.name                                                  AS zone_name,
    COUNT(DISTINCT bn.room_id)                              AS occupied_room_nights,
    COALESCE(SUM(bn.night_price), 0)                        AS room_revenue,
    (SELECT COUNT(*)
     FROM rooms r2
     JOIN room_types rt2 ON rt2.id = r2.room_type_id
     JOIN homestays h2   ON h2.id = rt2.homestay_id
     WHERE h2.zone_id = z.id AND r2.is_active = TRUE)       AS available_rooms_in_zone
FROM booking_nights bn
JOIN bookings b  ON b.id = bn.booking_id
JOIN homestays h ON h.id = b.homestay_id
JOIN zones z     ON z.id = h.zone_id
WHERE b.is_demo = FALSE
  AND b.status = 'COMPLETED'
GROUP BY bn.stay_date, z.id, z.code, z.name;

-- View 2: Tổng hợp 04 phân khu An Giang (Geo-map & Drill-down)
CREATE OR REPLACE VIEW vw_dashboard_zone_summary AS
SELECT
    z.code                                                                                          AS zone_code,
    z.name                                                                                          AS zone_name,
    z.center_lat,
    z.center_lng,
    COUNT(DISTINCT h.id) FILTER (WHERE h.approval_status = 'APPROVED')                              AS total_homestays,
    COUNT(DISTINCT r.id) FILTER (WHERE r.is_active = TRUE)                                          AS total_rooms,
    COUNT(DISTINCT b.id) FILTER (WHERE b.is_demo = FALSE AND b.status = 'COMPLETED')                AS completed_bookings,
    COUNT(DISTINCT b.id) FILTER (WHERE b.is_demo = FALSE AND b.status = 'CANCELLED')                AS cancelled_bookings,
    COALESCE(SUM(b.room_revenue) FILTER (WHERE b.is_demo = FALSE AND b.status = 'COMPLETED'), 0)    AS completed_room_revenue,
    COALESCE(SUM(b.experience_revenue) FILTER (WHERE b.is_demo = FALSE AND b.status = 'COMPLETED'), 0) AS completed_experience_revenue,
    COALESCE(SUM(b.room_revenue + b.experience_revenue) FILTER (WHERE b.is_demo = FALSE AND b.status = 'COMPLETED'), 0) AS gmv
FROM zones z
LEFT JOIN homestays h  ON h.zone_id = z.id
LEFT JOIN room_types rt ON rt.homestay_id = h.id
LEFT JOIN rooms r      ON r.room_type_id = rt.id
LEFT JOIN bookings b   ON b.homestay_id = h.id
GROUP BY z.id, z.code, z.name, z.center_lat, z.center_lng;

-- View 3: Phễu chuyển đổi 05 bước & Traffic Attribution (gom theo event_time)
CREATE OR REPLACE VIEW vw_dashboard_conversion_funnel AS
SELECT
    DATE(te.event_time)                                 AS event_date,
    COALESCE(z.code::TEXT, 'ALL')                       AS zone_code,
    COALESCE(te.utm_source, 'direct')                   AS utm_source,
    COALESCE(te.utm_campaign, 'none')                   AS utm_campaign,
    te.device_type,
    te.event_name,
    COUNT(*)                                            AS event_count,
    COUNT(DISTINCT te.session_id)                       AS unique_sessions
FROM tracking_events te
LEFT JOIN bookings b  ON b.id = te.booking_id
LEFT JOIN homestays h ON h.id = b.homestay_id
LEFT JOIN zones z     ON z.id = h.zone_id
WHERE te.is_demo = FALSE
  AND (b.id IS NULL OR b.is_demo = FALSE)
GROUP BY 1, 2, 3, 4, 5, 6;

-- View 4: Đối soát tài chính Escrow 85/15, Lead Time & Doanh thu giữ lại đơn hủy
CREATE OR REPLACE VIEW vw_dashboard_escrow_financials AS
SELECT
    b.id                                                                            AS booking_id,
    b.booking_code,
    z.code                                                                          AS zone_code,
    b.status                                                                        AS booking_status,
    b.check_in,
    b.check_out,
    (b.check_in - DATE(b.created_at))                                               AS lead_time_days,
    b.room_revenue,
    b.experience_revenue,
    (b.room_revenue + b.experience_revenue)                                         AS gmv,
    b.voucher_discount                                                              AS voucher_cost,
    b.total_amount,
    COALESCE((SELECT SUM(be.platform_margin) FROM booking_experiences be WHERE be.booking_id = b.id), 0) AS experience_margin,
    p.payout_type,
    COALESCE(p.base_room_amount, 0)                                                 AS settled_room_amount,
    COALESCE(p.host_amount, 0)                                                      AS host_85_amount,
    COALESCE(p.platform_commission, 0)                                              AS platform_15_fee,
    p.status                                                                        AS payout_status
FROM bookings b
JOIN homestays h ON h.id = b.homestay_id
JOIN zones z     ON z.id = h.zone_id
LEFT JOIN payouts p ON p.booking_id = b.id
WHERE b.is_demo = FALSE;

-- View 5: Giám sát an toàn vận hành (Security Monitor)
CREATE OR REPLACE VIEW vw_dashboard_security_monitor AS
SELECT
    DATE(created_at) AS log_date,
    event_type,
    COUNT(*)         AS alert_count
FROM security_logs
GROUP BY 1, 2;
