"""Trình kiểm định chất lượng dữ liệu tự động 5 lớp cho AnGiangStay (PostgreSQL 16).

Kiểm tra trực tiếp trên database thật (sau khi chạy V1..V4 và nạp seed_data.sql):
  Lớp 1 — Completeness: Đủ định lượng & ngưỡng kỳ vọng cho đủ 23/23 bảng mục tiêu.
  Lớp 2 — Integrity: 0 trùng lịch bookings/room_locks, kiểm tra đầy đủ check_in/check_out
          đơn demo, đối chiếu trực tiếp bảng gốc chống rò rỉ is_demo vào mọi BI View,
          khớp vouchers.used_count & homestays.avg_rating.
  Lớp 3 — Financial Reconciliation: 100% khớp booking_nights/experiences/payments/payouts,
          trần voucher 15% trên bảng gốc, 0đ lệch Escrow, Sàn không lỗ, View 1 = View 2 = View 4.
  Lớp 4 — Business Realism: Công suất ~56%, kiểm tra đủ 5 nhóm mùa vụ (an toàn không KeyError),
          Lead time lễ > thường, phễu 100-40-14-9-7% (chặn page_view=0), 100% tracking sinh ngược.
  Lớp 5 — Geo-bounds An Giang: 100% GPS nằm trong tỉnh An Giang, kiểm tra pair_count > 0 &
          max_km IS NOT NULL trước khi kiểm định khoảng cách Haversine.

Cách chạy:
    python data-seed/validate_data.py
    python data-seed/validate_data.py --container angiangstay-postgres
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from dataclasses import dataclass
from typing import Any


@dataclass
class CheckResult:
    layer: str
    name: str
    passed: bool
    detail: str


def run_sql_json(sql: str, container: str, db_user: str, db_name: str) -> list[dict[str, Any]]:
    """Chạy truy vấn SQL trên PostgreSQL qua docker exec và trả về list[dict] qua json_agg."""
    wrapped = (
        "SELECT COALESCE(json_agg(t), '[]'::json) "
        f"FROM ({sql.strip().rstrip(';')}) t;"
    )
    cmd = [
        "docker", "exec", "-i", container,
        "psql", "-X", "-t", "-A", "-v", "ON_ERROR_STOP=1",
        "-U", db_user, "-d", db_name,
    ]
    res = subprocess.run(cmd, input=wrapped.encode("utf-8"), capture_output=True)
    if res.returncode != 0:
        err = res.stderr.decode("utf-8", errors="replace")
        raise RuntimeError(f"Lỗi thực thi SQL:\n{err}\nQuery:\n{sql}")
    raw = res.stdout.decode("utf-8").strip()
    return json.loads(raw) if raw else []


def scalar(sql: str, container: str, db_user: str, db_name: str) -> Any:
    rows = run_sql_json(sql, container, db_user, db_name)
    if not rows:
        return None
    return next(iter(rows[0].values()))


def validate_database(container: str, db_user: str, db_name: str) -> tuple[list[CheckResult], dict[str, Any]]:
    q = lambda sql: run_sql_json(sql, container, db_user, db_name)  # noqa: E731
    s = lambda sql: scalar(sql, container, db_user, db_name)        # noqa: E731

    results: list[CheckResult] = []
    insights: dict[str, Any] = {}

    def record(layer: str, name: str, cond: bool, detail: str) -> None:
        results.append(CheckResult(layer=layer, name=name, passed=bool(cond), detail=detail))

    # ========================================================================
    # LỚP 1 — COMPLETENESS (ĐỦ ĐỊNH LƯỢNG & NGƯỠNG CHO CẢ 23/23 BẢNG)
    # ========================================================================
    counts = q("""
        SELECT
            (SELECT COUNT(*) FROM users) AS users,
            (SELECT COUNT(*) FROM zones) AS zones,
            (SELECT COUNT(*) FROM attractions) AS attractions,
            (SELECT COUNT(*) FROM homestays) AS homestays,
            (SELECT COUNT(*) FROM room_types) AS room_types,
            (SELECT COUNT(*) FROM rooms WHERE is_active = TRUE) AS rooms,
            (SELECT COUNT(*) FROM pricing_rules) AS pricing_rules,
            (SELECT COUNT(*) FROM room_locks) AS room_locks,
            (SELECT COUNT(*) FROM experiences WHERE is_active = TRUE) AS experiences,
            (SELECT COUNT(*) FROM vouchers) AS vouchers,
            (SELECT COUNT(*) FROM affiliates) AS affiliates,
            (SELECT COUNT(*) FROM blog_posts) AS blog_posts,
            (SELECT COUNT(*) FROM blog_post_homestays) AS blog_post_homestays,
            (SELECT COUNT(*) FROM bookings WHERE is_demo = FALSE) AS bookings_bi,
            (SELECT COUNT(*) FROM bookings WHERE is_demo = FALSE AND status = 'COMPLETED') AS completed_bi,
            (SELECT COUNT(*) FROM bookings WHERE is_demo = FALSE AND status = 'CANCELLED') AS cancelled_bi,
            (SELECT COUNT(*) FROM bookings WHERE is_demo = FALSE AND status = 'EXPIRED') AS expired_bi,
            (SELECT COUNT(*) FROM bookings WHERE is_demo = TRUE) AS bookings_demo,
            (SELECT COUNT(*) FROM booking_nights) AS booking_nights,
            (SELECT COUNT(*) FROM booking_experiences) AS booking_experiences,
            (SELECT COUNT(*) FROM payments) AS payments,
            (SELECT COUNT(*) FROM payouts) AS payouts,
            (SELECT COUNT(*) FROM contracts) AS contracts,
            (SELECT COUNT(*) FROM reviews) AS reviews,
            (SELECT COUNT(*) FROM email_logs) AS email_logs,
            (SELECT COUNT(*) FROM tracking_events WHERE is_demo = FALSE) AS tracking_bi,
            (SELECT COUNT(*) FROM security_logs) AS security_logs
    """)[0]
    insights["table_counts"] = counts

    record(
        "Lớp 1 - Định lượng",
        "7 bảng danh mục cốt lõi (4 khu, 12 GPS, 15 Homestay, 40 phòng, 15 tour, 6 blog, 3 voucher)",
        (
            counts["zones"] == 4
            and counts["attractions"] == 12
            and counts["homestays"] == 15
            and counts["rooms"] == 40
            and counts["experiences"] == 15
            and counts["blog_posts"] == 6
            and counts["vouchers"] == 3
        ),
        f"zones={counts['zones']}, attractions={counts['attractions']}, homestays={counts['homestays']}, "
        f"rooms={counts['rooms']}, experiences={counts['experiences']}, blogs={counts['blog_posts']}, vouchers={counts['vouchers']}",
    )

    settled_bi = counts["completed_bi"] + counts["cancelled_bi"]
    record(
        "Lớp 1 - Định lượng",
        "13 bảng phụ trợ & giao dịch còn lại đạt ngưỡng (đủ 23/23 bảng không rỗng)",
        (
            counts["users"] >= 150
            and counts["room_types"] == 30
            and counts["pricing_rules"] == 7
            and counts["room_locks"] > 0
            and counts["affiliates"] == 4
            and counts["blog_post_homestays"] >= 6
            and counts["booking_nights"] >= 3500
            and counts["booking_experiences"] > 0
            and counts["payments"] >= settled_bi
            and counts["payouts"] >= settled_bi
            and counts["contracts"] >= settled_bi
            and counts["reviews"] > 0
            and counts["email_logs"] >= settled_bi
        ),
        f"users={counts['users']}, room_types={counts['room_types']}, pricing_rules={counts['pricing_rules']}, "
        f"room_locks={counts['room_locks']}, affiliates={counts['affiliates']}, blog_hs={counts['blog_post_homestays']}, "
        f"nights={counts['booking_nights']}, b_exp={counts['booking_experiences']}, payments={counts['payments']}, "
        f"payouts={counts['payouts']}, contracts={counts['contracts']}, reviews={counts['reviews']}, emails={counts['email_logs']}",
    )

    record(
        "Lớp 1 - Định lượng",
        "Đơn 02 quý (2.200–2.250 đơn BI) + 20 đơn Demo tháng 12/2026",
        (
            2200 <= counts["bookings_bi"] <= 2250
            and counts["completed_bi"] == 1850
            and counts["cancelled_bi"] == 250
            and 100 <= counts["expired_bi"] <= 150
            and counts["bookings_demo"] == 20
        ),
        f"BI={counts['bookings_bi']} (COMPLETED={counts['completed_bi']}, CANCELLED={counts['cancelled_bi']}, "
        f"EXPIRED={counts['expired_bi']}), DEMO={counts['bookings_demo']}",
    )

    record(
        "Lớp 1 - Định lượng",
        "Tracking events BI (50.000–60.000) & Security logs (~400 đủ 5 loại)",
        50000 <= counts["tracking_bi"] <= 60000 and counts["security_logs"] == 400,
        f"tracking_bi={counts['tracking_bi']}, security_logs={counts['security_logs']}",
    )

    sec_types = q("SELECT event_type, SUM(alert_count) AS total FROM vw_dashboard_security_monitor GROUP BY event_type")
    record(
        "Lớp 1 - Định lượng",
        "Đủ 5 loại cảnh báo bảo mật trong vw_dashboard_security_monitor",
        len(sec_types) == 5 and all(int(r["total"]) > 0 for r in sec_types),
        ", ".join(f"{r['event_type']}={r['total']}" for r in sec_types),
    )

    # ========================================================================
    # LỚP 2 — INTEGRITY (0 TRÙNG LỊCH, CÁCH LY DEMO CHẶT, KHỚP VOUCHER & RATING)
    # ========================================================================
    overlap_bookings = s("""
        SELECT COUNT(*)
        FROM bookings b1
        JOIN bookings b2
          ON b1.id < b2.id
         AND b1.room_id = b2.room_id
         AND b1.status IN ('PENDING_HOLD', 'CONFIRMED', 'COMPLETED')
         AND b2.status IN ('PENDING_HOLD', 'CONFIRMED', 'COMPLETED')
         AND daterange(b1.check_in, b1.check_out, '[)') && daterange(b2.check_in, b2.check_out, '[)')
    """)
    record(
        "Lớp 2 - Toàn vẹn",
        "0 trùng lịch giữa các đơn đặt phòng (bookings <-> bookings)",
        overlap_bookings == 0,
        f"overlap_pairs={overlap_bookings}",
    )

    overlap_locks = s("""
        SELECT COUNT(*)
        FROM room_locks rl
        JOIN bookings b
          ON b.room_id = rl.room_id
         AND b.status IN ('PENDING_HOLD', 'CONFIRMED', 'COMPLETED')
         AND rl.lock_date >= b.check_in
         AND rl.lock_date < b.check_out
    """)
    record(
        "Lớp 2 - Toàn vẹn",
        "0 xung đột giữa khóa lịch thủ công và đơn phòng (room_locks <-> bookings)",
        overlap_locks == 0,
        f"lock_conflicts={overlap_locks}",
    )

    bad_period = s("""
        SELECT COUNT(*) FROM bookings
        WHERE is_demo = FALSE
          AND (check_in < DATE '2026-01-01' OR check_out > DATE '2026-07-01' OR nights <> (check_out - check_in))
    """)
    # Kiểm tra cả check_in, check_out, nights và năm 2026 của đơn Demo
    bad_demo_dates = s("""
        SELECT COUNT(*) FROM bookings
        WHERE is_demo = TRUE
          AND (
              check_in < DATE '2026-12-01'
              OR check_in > DATE '2026-12-31'
              OR check_out <= check_in
              OR check_out > DATE '2027-01-05'
              OR EXTRACT(YEAR FROM check_in) <> 2026
              OR nights <> (check_out - check_in)
          )
    """)
    # Đối chiếu trực tiếp tổng View 1 & View 3 với bảng gốc lọc is_demo = FALSE (bắt rò rỉ ở MỌI ngày)
    demo_isolation = q("""
        SELECT
            (SELECT COUNT(*) FROM vw_dashboard_daily_occupancy_revpar WHERE stay_date >= DATE '2026-07-01') AS v1_after_q2,
            (SELECT COALESCE(SUM(occupied_room_nights), 0) FROM vw_dashboard_daily_occupancy_revpar)
              - (SELECT COUNT(*) FROM booking_nights bn JOIN bookings b ON b.id = bn.booking_id
                 WHERE b.is_demo = FALSE AND b.status = 'COMPLETED') AS v1_nights_vs_raw_diff,
            (SELECT COALESCE(SUM(room_revenue), 0) FROM vw_dashboard_daily_occupancy_revpar)
              - (SELECT COALESCE(SUM(bn.night_price), 0) FROM booking_nights bn JOIN bookings b ON b.id = bn.booking_id
                 WHERE b.is_demo = FALSE AND b.status = 'COMPLETED') AS v1_rev_vs_raw_diff,
            (SELECT COALESCE(SUM(event_count), 0) FROM vw_dashboard_conversion_funnel)
              - (SELECT COUNT(*) FROM tracking_events te LEFT JOIN bookings b ON b.id = te.booking_id
                 WHERE te.is_demo = FALSE AND (b.id IS NULL OR b.is_demo = FALSE)) AS v3_events_vs_raw_diff,
            (SELECT COUNT(*) FROM vw_dashboard_escrow_financials v
             JOIN bookings b ON b.id = v.booking_id WHERE b.is_demo = TRUE) AS demo_leak_v4
    """)[0]
    record(
        "Lớp 2 - Toàn vẹn",
        "Phạm vi ngày Q1–Q2 & Demo (check_in/check_out 2026) + Cách ly 100% is_demo trên V1/V3/V4",
        (
            bad_period == 0
            and bad_demo_dates == 0
            and demo_isolation["v1_after_q2"] == 0
            and demo_isolation["v1_nights_vs_raw_diff"] == 0
            and demo_isolation["v1_rev_vs_raw_diff"] == 0
            and demo_isolation["v3_events_vs_raw_diff"] == 0
            and demo_isolation["demo_leak_v4"] == 0
        ),
        f"bad_period={bad_period}, bad_demo_dates={bad_demo_dates}, "
        f"v1_raw_diff=(nights:{demo_isolation['v1_nights_vs_raw_diff']}, rev:{demo_isolation['v1_rev_vs_raw_diff']}), "
        f"v3_raw_diff={demo_isolation['v3_events_vs_raw_diff']}, v4_demo_leak={demo_isolation['demo_leak_v4']}",
    )

    voucher_mismatch = s("""
        SELECT COUNT(*) FROM vouchers v
        WHERE v.used_count > v.usage_limit
           OR v.used_count <> (
               SELECT COUNT(*) FROM bookings b
               WHERE b.voucher_id = v.id AND b.status <> 'EXPIRED'
           )
    """)
    rating_mismatch = s("""
        SELECT COUNT(*) FROM homestays h
        WHERE h.review_count <> (SELECT COUNT(*) FROM reviews r WHERE r.homestay_id = h.id)
           OR h.avg_rating <> COALESCE((SELECT ROUND(AVG(r.rating)::numeric, 2) FROM reviews r WHERE r.homestay_id = h.id), 0.00)
    """)
    record(
        "Lớp 2 - Toàn vẹn",
        "Khớp tuyệt đối vouchers.used_count (EXPIRED nhả lượt) & homestays.avg_rating (Trigger V3)",
        voucher_mismatch == 0 and rating_mismatch == 0,
        f"voucher_mismatch={voucher_mismatch}, rating_mismatch={rating_mismatch}",
    )

    # Kiểm tra toàn vẹn timeline tài khoản: không có booking / tracking / security nào trước users.created_at
    user_timeline = q("""
        SELECT
            (SELECT COUNT(*) FROM bookings b JOIN users u ON u.id = b.user_id
             WHERE b.created_at < u.created_at) AS booking_before_user,
            (SELECT COUNT(*) FROM tracking_events te JOIN users u ON u.id = te.user_id
             WHERE te.event_time < u.created_at) AS tracking_before_user,
            (SELECT COUNT(*) FROM security_logs sl JOIN users u ON u.id = sl.user_id
             WHERE sl.created_at < u.created_at) AS security_before_user
    """)[0]
    record(
        "Lớp 2 - Toàn vẹn",
        "0 đơn hàng, sự kiện tracking hoặc security log xảy ra trước khi tài khoản khách được tạo",
        (
            user_timeline["booking_before_user"] == 0
            and user_timeline["tracking_before_user"] == 0
            and user_timeline["security_before_user"] == 0
        ),
        f"booking_before_user={user_timeline['booking_before_user']}, "
        f"tracking_before_user={user_timeline['tracking_before_user']}, "
        f"security_before_user={user_timeline['security_before_user']}",
    )

    # Kiểm tra timeline 20 đơn Demo tháng 12/2026 theo mốc tham chiếu 2026-12-12 21:30:00
    demo_timeline = q("""
        SELECT
            (SELECT COUNT(*) FROM bookings
             WHERE is_demo = TRUE AND status = 'COMPLETED' AND check_out > DATE '2026-12-12') AS demo_completed_future_out,
            (SELECT COUNT(*) FROM bookings
             WHERE is_demo = TRUE AND created_at > TIMESTAMP '2026-12-12 21:30:00') AS demo_future_created,
            (SELECT COUNT(*) FROM bookings
             WHERE is_demo = TRUE AND status = 'PENDING_HOLD' AND hold_expires_at < TIMESTAMP '2026-12-12 21:30:00') AS demo_expired_holds,
            (SELECT COUNT(*) FROM email_logs e JOIN bookings b ON b.id = e.booking_id
             WHERE b.is_demo = TRUE AND e.sent_at > TIMESTAMP '2026-12-12 21:30:00') AS demo_future_emails,
            (SELECT COUNT(*) FROM reviews r JOIN bookings b ON b.id = r.booking_id
             WHERE b.is_demo = TRUE AND r.created_at > TIMESTAMP '2026-12-12 21:30:00') AS demo_future_reviews
    """)[0]
    record(
        "Lớp 2 - Toàn vẹn",
        "20 đơn Demo có timeline hợp lý (không COMPLETED/created/email/review tương lai, PENDING_HOLD còn hạn)",
        (
            demo_timeline["demo_completed_future_out"] == 0
            and demo_timeline["demo_future_created"] == 0
            and demo_timeline["demo_expired_holds"] == 0
            and demo_timeline["demo_future_emails"] == 0
            and demo_timeline["demo_future_reviews"] == 0
        ),
        f"completed_future_out={demo_timeline['demo_completed_future_out']}, "
        f"future_created={demo_timeline['demo_future_created']}, "
        f"expired_holds={demo_timeline['demo_expired_holds']}, "
        f"future_emails={demo_timeline['demo_future_emails']}, "
        f"future_reviews={demo_timeline['demo_future_reviews']}",
    )

    # ========================================================================
    # LỚP 3 — FINANCIAL RECONCILIATION (ĐỐI SOÁT TÀI CHÍNH BẢNG GỐC + VIEWS)
    # ========================================================================
    booking_math_errors = s("""
        SELECT COUNT(*) FROM bookings b
        WHERE b.room_revenue <> COALESCE((SELECT SUM(bn.night_price) FROM booking_nights bn WHERE bn.booking_id = b.id), 0)
           OR b.experience_revenue <> COALESCE((SELECT SUM(be.subtotal) FROM booking_experiences be WHERE be.booking_id = b.id), 0)
           OR b.total_amount <> (b.room_revenue + b.experience_revenue - b.voucher_discount)
    """)
    record(
        "Lớp 3 - Tài chính",
        "100% đơn khớp tổng tiền đêm, tổng trải nghiệm và total_amount",
        booking_math_errors == 0,
        f"booking_math_errors={booking_math_errors}",
    )

    # Kiểm tra trực tiếp trên bảng gốc payments, payouts và trần bảo vệ Voucher 15%
    raw_financial_checks = q("""
        SELECT
            (SELECT COUNT(*) FROM payments p JOIN bookings b ON b.id = p.booking_id
             WHERE p.status IN ('PAID', 'REFUNDED') AND p.amount <> b.total_amount) AS bad_payment_amounts,
            (SELECT COUNT(*) FROM payouts
             WHERE host_amount < 0 OR platform_commission < 0
                OR (host_amount + platform_commission) <> base_room_amount) AS bad_payout_splits,
            (SELECT COUNT(*) FROM bookings
             WHERE voucher_discount > (room_revenue - ROUND(room_revenue * 0.85, 0))) AS voucher_over_cap
    """)[0]
    record(
        "Lớp 3 - Tài chính",
        "Đối soát trực tiếp bảng gốc payments, payouts (85/15) & trần Voucher <= 15% tiền phòng",
        (
            raw_financial_checks["bad_payment_amounts"] == 0
            and raw_financial_checks["bad_payout_splits"] == 0
            and raw_financial_checks["voucher_over_cap"] == 0
        ),
        f"bad_payments={raw_financial_checks['bad_payment_amounts']}, "
        f"bad_payouts={raw_financial_checks['bad_payout_splits']}, "
        f"voucher_over_cap={raw_financial_checks['voucher_over_cap']}",
    )

    escrow_check = q("""
        SELECT
            COUNT(*) FILTER (WHERE escrow_balance_diff <> 0) AS unbalanced_rows,
            COUNT(*) FILTER (WHERE platform_net_revenue < 0) AS negative_platform_rows,
            COALESCE(MIN(platform_net_revenue), 0) AS min_platform_net,
            COALESCE(SUM(total_amount) FILTER (WHERE booking_status = 'COMPLETED'), 0) AS completed_total,
            COALESCE(SUM(platform_net_revenue), 0) AS total_platform_net
        FROM vw_dashboard_escrow_financials
    """)[0]
    insights["escrow_check"] = escrow_check
    record(
        "Lớp 3 - Tài chính",
        "100% đơn cân bằng Escrow lệch 0 VNĐ & Sàn không lỗ (platform_net_revenue >= 0)",
        escrow_check["unbalanced_rows"] == 0 and escrow_check["negative_platform_rows"] == 0,
        f"unbalanced={escrow_check['unbalanced_rows']}, negative_platform={escrow_check['negative_platform_rows']}, "
        f"min_net={escrow_check['min_platform_net']} VND, total_platform_net={escrow_check['total_platform_net']} VND",
    )

    view_cross = q("""
        SELECT
            (SELECT COALESCE(SUM(room_revenue), 0) FROM vw_dashboard_daily_occupancy_revpar) AS v1_room,
            (SELECT COALESCE(SUM(completed_room_revenue), 0) FROM vw_dashboard_zone_summary) AS v2_room,
            (SELECT COALESCE(SUM(room_revenue), 0) FROM vw_dashboard_escrow_financials WHERE booking_status = 'COMPLETED') AS v4_room,
            (SELECT COALESCE(SUM(gmv), 0) FROM vw_dashboard_zone_summary) AS v2_gmv,
            (SELECT COALESCE(SUM(gmv), 0) FROM vw_dashboard_escrow_financials WHERE booking_status = 'COMPLETED') AS v4_gmv
    """)[0]
    record(
        "Lớp 3 - Tài chính",
        "Khớp chéo doanh thu giữa View 1 = View 2 = View 4 (từng đồng)",
        (
            view_cross["v1_room"] == view_cross["v2_room"] == view_cross["v4_room"]
            and view_cross["v2_gmv"] == view_cross["v4_gmv"]
        ),
        f"room_rev={view_cross['v1_room']} VND (V1=V2=V4), GMV={view_cross['v2_gmv']} VND (V2=V4)",
    )

    # ========================================================================
    # LỚP 4 — BUSINESS REALISM (CÔNG SUẤT ~56%, MÙA VỤ, PHỄU & TRACKING NGƯỢC)
    # ========================================================================
    occ = q("""
        SELECT
            COUNT(DISTINCT stay_date) AS active_days,
            COALESCE(SUM(occupied_room_nights), 0) AS occupied_nights,
            ROUND(COALESCE(SUM(occupied_room_nights), 0)::numeric * 100.0 / (40 * 181), 2) AS occupancy_pct,
            COALESCE(ROUND(SUM(room_revenue)::numeric / NULLIF(SUM(occupied_room_nights), 0), 0), 0) AS adr_vnd,
            ROUND(COALESCE(SUM(room_revenue), 0)::numeric / (40 * 181), 0) AS revpar_vnd
        FROM vw_dashboard_daily_occupancy_revpar
    """)[0]
    insights["occupancy_summary"] = occ
    record(
        "Lớp 4 - Hợp lý BI",
        "Công suất phòng toàn hệ thống đạt mục tiêu ~56% (54%–58%)",
        54.0 <= float(occ["occupancy_pct"]) <= 58.0 and occ["active_days"] == 181,
        f"occupancy={occ['occupancy_pct']}% ({occ['occupied_nights']}/7240 nights, {occ['active_days']} days), "
        f"ADR={occ['adr_vnd']} VND, RevPAR={occ['revpar_vnd']} VND",
    )

    seasonality = q("""
        WITH daily AS (
            SELECT
                stay_date,
                zone_code,
                occupied_room_nights,
                available_rooms_in_zone,
                room_revenue,
                CASE
                    WHEN stay_date BETWEEN DATE '2026-02-14' AND DATE '2026-02-22' THEN '1_TET_2026'
                    WHEN stay_date BETWEEN DATE '2026-04-30' AND DATE '2026-05-01' THEN '2_LE_30_4'
                    WHEN stay_date BETWEEN DATE '2026-06-06' AND DATE '2026-06-12' AND zone_code = 'CHAU_DOC' THEN '3_VIA_BA_CHAU_DOC'
                    WHEN EXTRACT(ISODOW FROM stay_date) IN (5, 6) THEN '4_CUOI_TUAN'
                    ELSE '5_NGAY_THUONG'
                END AS season_bucket
            FROM vw_dashboard_daily_occupancy_revpar
        )
        SELECT
            season_bucket,
            ROUND(SUM(occupied_room_nights)::numeric * 100.0 / NULLIF(SUM(available_rooms_in_zone), 0), 2) AS occ_pct,
            ROUND(SUM(room_revenue)::numeric / NULLIF(SUM(occupied_room_nights), 0), 0) AS adr_vnd,
            ROUND(SUM(room_revenue)::numeric / NULLIF(SUM(available_rooms_in_zone), 0), 0) AS revpar_vnd
        FROM daily
        GROUP BY season_bucket
        ORDER BY season_bucket
    """)
    insights["seasonality"] = seasonality
    season_map = {r["season_bucket"]: r for r in seasonality}
    required_buckets = {"1_TET_2026", "2_LE_30_4", "3_VIA_BA_CHAU_DOC", "4_CUOI_TUAN", "5_NGAY_THUONG"}
    missing_buckets = sorted(required_buckets - set(season_map.keys()))

    if missing_buckets:
        record(
            "Lớp 4 - Hợp lý BI",
            "Đỉnh mùa vụ (Tết, 30/04–01/05, Vía Bà Châu Đốc, Cuối tuần) có RevPAR vượt rõ rệt Ngày thường",
            False,
            f"Thiếu dữ liệu nhóm mùa vụ: {', '.join(missing_buckets)}",
        )
    else:
        weekday_revpar = float(season_map["5_NGAY_THUONG"]["revpar_vnd"])
        peaks_higher = (
            weekday_revpar > 0
            and float(season_map["1_TET_2026"]["revpar_vnd"]) > weekday_revpar * 1.4
            and float(season_map["2_LE_30_4"]["revpar_vnd"]) > weekday_revpar * 1.3
            and float(season_map["3_VIA_BA_CHAU_DOC"]["revpar_vnd"]) > weekday_revpar * 1.4
            and float(season_map["4_CUOI_TUAN"]["revpar_vnd"]) > weekday_revpar * 1.2
        )
        record(
            "Lớp 4 - Hợp lý BI",
            "Đỉnh mùa vụ (Tết, 30/04–01/05, Vía Bà Châu Đốc, Cuối tuần) có RevPAR vượt rõ rệt Ngày thường",
            peaks_higher,
            " | ".join(f"{r['season_bucket']}: Occ={r['occ_pct']}%, RevPAR={r['revpar_vnd']}" for r in seasonality),
        )

    lead_time = q("""
        SELECT
            ROUND(AVG(lead_time_days) FILTER (
                WHERE check_in BETWEEN DATE '2026-02-14' AND DATE '2026-02-22'
                   OR check_in BETWEEN DATE '2026-04-30' AND DATE '2026-05-01'
                   OR (check_in BETWEEN DATE '2026-06-06' AND DATE '2026-06-12' AND zone_code = 'CHAU_DOC')
            )::numeric, 1) AS holiday_lead_days,
            ROUND(AVG(lead_time_days) FILTER (
                WHERE NOT (
                    check_in BETWEEN DATE '2026-02-14' AND DATE '2026-02-22'
                    OR check_in BETWEEN DATE '2026-04-30' AND DATE '2026-05-01'
                    OR (check_in BETWEEN DATE '2026-06-06' AND DATE '2026-06-12' AND zone_code = 'CHAU_DOC')
                )
            )::numeric, 1) AS normal_lead_days
        FROM vw_dashboard_escrow_financials
        WHERE booking_status = 'COMPLETED'
    """)[0]
    insights["lead_time"] = lead_time
    has_lead_data = lead_time["holiday_lead_days"] is not None and lead_time["normal_lead_days"] is not None
    record(
        "Lớp 4 - Hợp lý BI",
        "Lead time đặt sớm dịp Lễ cao hơn Ngày thường",
        has_lead_data and float(lead_time["holiday_lead_days"]) > float(lead_time["normal_lead_days"]) * 1.5,
        f"Lễ={lead_time['holiday_lead_days']} ngày vs Thường={lead_time['normal_lead_days']} ngày",
    )

    funnel = q("""
        SELECT event_name, SUM(unique_sessions) AS sessions
        FROM vw_dashboard_conversion_funnel
        GROUP BY event_name
    """)
    funnel_map = {r["event_name"]: int(r["sessions"]) for r in funnel}
    pv = funnel_map.get("page_view", 0)
    if pv <= 0:
        insights["funnel_pct"] = {}
        record(
            "Lớp 4 - Hợp lý BI",
            "Tỷ lệ phễu chuyển đổi đạt chuẩn 100% – 40% – 14% – 9% – 7%",
            False,
            "Không có phiên page_view nào (page_view=0) trong vw_dashboard_conversion_funnel",
        )
    else:
        funnel_pct = {k: round(v * 100.0 / pv, 2) for k, v in funnel_map.items()}
        insights["funnel_pct"] = funnel_pct
        record(
            "Lớp 4 - Hợp lý BI",
            "Tỷ lệ phễu chuyển đổi đạt chuẩn 100% – 40% – 14% – 9% – 7%",
            (
                funnel_pct.get("page_view") == 100.0
                and abs(funnel_pct.get("homestay_view", 0) - 40.0) <= 0.5
                and abs(funnel_pct.get("select_room", 0) - 14.0) <= 0.5
                and abs(funnel_pct.get("start_checkout", 0) - 9.0) <= 0.5
                and abs(funnel_pct.get("booking_confirmed", 0) - 7.0) <= 0.5
            ),
            f"page_view={funnel_pct.get('page_view')}% -> homestay_view={funnel_pct.get('homestay_view')}% -> "
            f"select_room={funnel_pct.get('select_room')}% -> start_checkout={funnel_pct.get('start_checkout')}% -> "
            f"booking_confirmed={funnel_pct.get('booking_confirmed')}%",
        )

    bad_tracking_links = s("""
        SELECT COUNT(*)
        FROM tracking_events te
        JOIN bookings b ON b.id = te.booking_id
        WHERE te.event_time > b.created_at
           OR te.user_id IS DISTINCT FROM b.user_id
           OR te.is_demo <> b.is_demo
    """)
    record(
        "Lớp 4 - Hợp lý BI",
        "100% tracking_events sinh ngược thỏa event_time <= created_at & khớp user_id/is_demo",
        bad_tracking_links == 0,
        f"bad_tracking_links={bad_tracking_links}",
    )

    utm_share = q("""
        SELECT utm_source, SUM(unique_sessions) AS sessions
        FROM vw_dashboard_conversion_funnel
        WHERE event_name = 'page_view'
        GROUP BY utm_source
        ORDER BY sessions DESC
    """)
    insights["utm_page_views"] = utm_share

    # Kiểm tra tương quan Affiliate: số đơn tỷ lệ thuận với click_count, CVR hợp lý (0.5%–4.0%)
    aff_stats = q("""
        SELECT
            a.code,
            a.click_count,
            COUNT(b.id) AS booking_count,
            ROUND(COUNT(b.id)::numeric * 100.0 / NULLIF(a.click_count, 0), 2) AS cvr_pct
        FROM affiliates a
        LEFT JOIN bookings b ON b.affiliate_id = a.id
        GROUP BY a.id, a.code, a.click_count
        ORDER BY a.click_count DESC
    """)
    aff_cvrs = [float(r["cvr_pct"]) for r in aff_stats if r["cvr_pct"] is not None]
    aff_ok = (
        len(aff_stats) == 4
        and int(aff_stats[0]["booking_count"]) > int(aff_stats[-1]["booking_count"]) * 3
        and all(0.5 <= c <= 4.0 for c in aff_cvrs)
    )
    record(
        "Lớp 4 - Hợp lý BI",
        "Phân bổ đơn Affiliate tỷ lệ thuận với click_count (CVR hợp lý 0.5%–4.0%)",
        aff_ok,
        " | ".join(f"{r['code']}({r['click_count']} clicks -> {r['booking_count']} đơn, {r['cvr_pct']}%)" for r in aff_stats),
    )

    # ========================================================================
    # LỚP 5 — GEO-BOUNDS AN GIANG & HAVERSINE
    # ========================================================================
    bad_gps = s("""
        SELECT
            (SELECT COUNT(*) FROM homestays WHERE lat NOT BETWEEN 10.18 AND 10.96 OR lng NOT BETWEEN 104.78 AND 105.58)
          + (SELECT COUNT(*) FROM attractions WHERE lat NOT BETWEEN 10.18 AND 10.96 OR lng NOT BETWEEN 104.78 AND 105.58)
    """)
    geo_dist = q("""
        SELECT
            COUNT(*) AS pair_count,
            MIN(fn_haversine_km(h.lat, h.lng, a.lat, a.lng)) AS min_km,
            ROUND(AVG(fn_haversine_km(h.lat, h.lng, a.lat, a.lng))::numeric, 2) AS avg_km,
            MAX(fn_haversine_km(h.lat, h.lng, a.lat, a.lng)) AS max_km
        FROM homestays h
        JOIN attractions a ON a.zone_id = h.zone_id
    """)[0]
    insights["same_zone_haversine_km"] = geo_dist
    has_geo_pairs = (
        int(geo_dist["pair_count"]) > 0
        and geo_dist["min_km"] is not None
        and geo_dist["max_km"] is not None
    )
    record(
        "Lớp 5 - Địa lý GPS",
        "100% GPS nằm trong tỉnh An Giang & khoảng cách Haversine cùng phân khu hợp lý (<= 20 km)",
        bad_gps == 0 and has_geo_pairs and float(geo_dist["max_km"]) <= 20.0,
        f"bad_gps={bad_gps}, pairs={geo_dist['pair_count']}, "
        f"same_zone_dist: min={geo_dist['min_km']} km, avg={geo_dist['avg_km']} km, max={geo_dist['max_km']} km",
    )

    return results, insights


def main() -> None:
    parser = argparse.ArgumentParser(description="Kiểm định chất lượng dữ liệu 5 lớp cho AnGiangStay")
    parser.add_argument("--container", default="angiangstay-postgres", help="Tên Docker container PostgreSQL")
    parser.add_argument("--db-user", default=os.getenv("DB_USERNAME", "angiangstay"))
    parser.add_argument("--db-name", default=os.getenv("DB_NAME", "angiangstay"))
    args = parser.parse_args()

    results, insights = validate_database(args.container, args.db_user, args.db_name)

    passed_count = sum(1 for r in results if r.passed)
    total_count = len(results)

    print("=" * 88)
    print(f"BÁO CÁO KIỂM ĐỊNH CHẤT LƯỢNG DỮ LIỆU ANGIANGSTAY ({passed_count}/{total_count} PASS)")
    print("=" * 88)
    for idx, r in enumerate(results, start=1):
        tag = "PASS" if r.passed else "FAIL"
        print(f"[{tag}] {idx:02d}. ({r.layer}) {r.name}")
        print(f"       -> {r.detail}")

    print("\n--- PHÂN BỔ MÙA VỤ (VIEW 1: OCCUPANCY & REVPAR) ---")
    for row in insights["seasonality"]:
        print(
            f"  {row['season_bucket']:18s} | Occ = {float(row['occ_pct']):6.2f}% | "
            f"ADR = {int(row['adr_vnd']):>9,} VND | RevPAR = {int(row['revpar_vnd']):>9,} VND"
        )

    print("\n--- NGUỒN TRAFFIC (VIEW 3: PAGE_VIEW SESSIONS) ---")
    for row in insights["utm_page_views"]:
        print(f"  {row['utm_source']:14s} | {int(row['sessions']):>6,} sessions")

    print("=" * 88)
    if passed_count != total_count:
        print(f"[FAILED] Có {total_count - passed_count} tiêu chí chưa đạt!")
        sys.exit(1)
    print("[SUCCESS] 100% tiêu chí kiểm định 5 lớp ĐẠT CHUẨN!")


if __name__ == "__main__":
    main()
