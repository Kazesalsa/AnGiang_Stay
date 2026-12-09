-- ============================================================================
-- V4__refine_analytics_views.sql
-- Kế thừa trên V3__triggers_and_analytics_views.sql (CREATE OR REPLACE VIEW):
--   1. Sửa lỗi nhân bản doanh thu (Cartesian fan-out khi JOIN rooms + bookings)
--      trong vw_dashboard_zone_summary.
--   2. Bổ sung cột hoàn tiền & đối soát tách Phòng/Trải nghiệm trong
--      vw_dashboard_escrow_financials khớp 100% với docs/kpi-dictionary.md:
--      refund_rate, refund_amount, partner_cost, platform_net_revenue, escrow_balance_diff.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. VIEW 2 (FIX FAN-OUT): Tổng hợp 04 phân khu An Giang (Geo-map & Drill-down)
--    Tách riêng CTE tồn kho phòng (zone_inventory) và CTE giao dịch (zone_bookings)
--    để tổng GMV 04 phân khu khớp tuyệt đối 100% với bảng bookings & View 1.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_dashboard_zone_summary AS
WITH zone_inventory AS (
    SELECT
        h.zone_id,
        COUNT(DISTINCT h.id) FILTER (WHERE h.approval_status = 'APPROVED')                         AS total_homestays,
        COUNT(DISTINCT r.id) FILTER (WHERE h.approval_status = 'APPROVED' AND r.is_active = TRUE)  AS total_rooms
    FROM homestays h
    LEFT JOIN room_types rt ON rt.homestay_id = h.id
    LEFT JOIN rooms r       ON r.room_type_id = rt.id
    GROUP BY h.zone_id
),
zone_bookings AS (
    SELECT
        h.zone_id,
        COUNT(b.id) FILTER (WHERE b.status = 'COMPLETED')                                            AS completed_bookings,
        COUNT(b.id) FILTER (WHERE b.status = 'CANCELLED')                                            AS cancelled_bookings,
        COALESCE(SUM(b.room_revenue) FILTER (WHERE b.status = 'COMPLETED'), 0)                       AS completed_room_revenue,
        COALESCE(SUM(b.experience_revenue) FILTER (WHERE b.status = 'COMPLETED'), 0)                 AS completed_experience_revenue,
        COALESCE(SUM(b.room_revenue + b.experience_revenue) FILTER (WHERE b.status = 'COMPLETED'), 0) AS gmv
    FROM bookings b
    JOIN homestays h ON h.id = b.homestay_id
    WHERE b.is_demo = FALSE
    GROUP BY h.zone_id
)
SELECT
    z.code                                       AS zone_code,
    z.name                                       AS zone_name,
    z.center_lat,
    z.center_lng,
    COALESCE(zi.total_homestays, 0)              AS total_homestays,
    COALESCE(zi.total_rooms, 0)                  AS total_rooms,
    COALESCE(zb.completed_bookings, 0)           AS completed_bookings,
    COALESCE(zb.cancelled_bookings, 0)           AS cancelled_bookings,
    COALESCE(zb.completed_room_revenue, 0)       AS completed_room_revenue,
    COALESCE(zb.completed_experience_revenue, 0) AS completed_experience_revenue,
    COALESCE(zb.gmv, 0)                          AS gmv
FROM zones z
LEFT JOIN zone_inventory zi ON zi.zone_id = z.id
LEFT JOIN zone_bookings  zb ON zb.zone_id = z.id;

-- ----------------------------------------------------------------------------
-- 2. VIEW 4 (CHUẨN HÓA ESCROW): Đối soát tài chính 85/15, Lead Time & Cân bằng 0đ
--    Giữ nguyên 18 cột đầu từ V3 và bổ sung 5 cột chuẩn KPI Dictionary ở cuối:
--      refund_rate, refund_amount, partner_cost, platform_net_revenue, escrow_balance_diff
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_dashboard_escrow_financials AS
WITH exp_agg AS (
    SELECT
        be.booking_id,
        COALESCE(SUM(be.subtotal), 0)        AS exp_subtotal,
        COALESCE(SUM(be.platform_margin), 0) AS exp_margin,
        CASE
            WHEN COALESCE(SUM(be.subtotal), 0) > 0
                THEN SUM(be.platform_margin) / SUM(be.subtotal)
            ELSE 0.20
        END AS effective_margin_rate
    FROM booking_experiences be
    GROUP BY be.booking_id
),
base AS (
    SELECT
        b.id                                            AS booking_id,
        b.booking_code,
        z.code                                          AS zone_code,
        b.status                                        AS booking_status,
        b.check_in,
        b.check_out,
        (b.check_in - DATE(b.created_at))               AS lead_time_days,
        b.room_revenue,
        b.experience_revenue,
        (b.room_revenue + b.experience_revenue)         AS gmv,
        b.voucher_discount                              AS voucher_cost,
        b.total_amount,
        p.payout_type,
        COALESCE(p.base_room_amount, 0)                 AS settled_room_amount,
        COALESCE(p.host_amount, 0)                      AS host_85_amount,
        COALESCE(p.platform_commission, 0)              AS platform_15_fee,
        p.status                                        AS payout_status,
        COALESCE(b.refund_rate, 0.00)                   AS refund_rate,
        COALESCE(b.refund_amount, 0)                    AS refund_amount,
        COALESCE(ea.exp_margin, 0)                      AS raw_exp_margin,
        COALESCE(ea.effective_margin_rate, 0.20)        AS effective_margin_rate,
        CASE
            WHEN b.status = 'COMPLETED' THEN b.experience_revenue
            WHEN b.status = 'CANCELLED' THEN GREATEST(0, (b.total_amount - COALESCE(b.refund_amount, 0)) - COALESCE(p.base_room_amount, 0))
            ELSE 0
        END AS exp_retained
    FROM bookings b
    JOIN homestays h ON h.id = b.homestay_id
    JOIN zones z     ON z.id = h.zone_id
    LEFT JOIN payouts p  ON p.booking_id = b.id
    LEFT JOIN exp_agg ea ON ea.booking_id = b.id
    WHERE b.is_demo = FALSE
),
computed AS (
    SELECT
        base.*,
        CASE
            WHEN base.booking_status = 'COMPLETED' THEN base.experience_revenue - base.raw_exp_margin
            WHEN base.booking_status = 'CANCELLED' THEN ROUND(base.exp_retained * (1 - base.effective_margin_rate), 0)
            ELSE 0
        END AS partner_cost_calc
    FROM base
),
final_calc AS (
    SELECT
        computed.*,
        CASE
            WHEN computed.booking_status = 'COMPLETED' THEN computed.raw_exp_margin
            WHEN computed.booking_status = 'CANCELLED' THEN computed.exp_retained - computed.partner_cost_calc
            ELSE 0
        END AS experience_margin_calc
    FROM computed
)
SELECT
    fc.booking_id,
    fc.booking_code,
    fc.zone_code,
    fc.booking_status,
    fc.check_in,
    fc.check_out,
    fc.lead_time_days,
    fc.room_revenue,
    fc.experience_revenue,
    fc.gmv,
    fc.voucher_cost,
    fc.total_amount,
    fc.experience_margin_calc                                                 AS experience_margin,
    fc.payout_type,
    fc.settled_room_amount,
    fc.host_85_amount,
    fc.platform_15_fee,
    fc.payout_status,
    fc.refund_rate,
    fc.refund_amount,
    fc.partner_cost_calc                                                      AS partner_cost,
    CASE
        WHEN fc.booking_status = 'COMPLETED'
            THEN fc.platform_15_fee + fc.experience_margin_calc - fc.voucher_cost
        WHEN fc.booking_status = 'CANCELLED'
            THEN fc.platform_15_fee + fc.experience_margin_calc
        ELSE 0
    END                                                                       AS platform_net_revenue,
    CASE
        WHEN fc.booking_status IN ('COMPLETED', 'CANCELLED')
            THEN (
                fc.refund_amount
                + fc.host_85_amount
                + (CASE
                    WHEN fc.booking_status = 'COMPLETED'
                        THEN fc.platform_15_fee + fc.experience_margin_calc - fc.voucher_cost
                    ELSE fc.platform_15_fee + fc.experience_margin_calc
                  END)
                + fc.partner_cost_calc
            ) - fc.total_amount
        ELSE 0
    END                                                                       AS escrow_balance_diff
FROM final_calc fc;
