"""Kiểm định chất lượng dữ liệu 5 lớp AnGiangStay (PostgreSQL 16, sau migration V1..V6 & nạp seed).

python data-seed/validate_data.py [--container angiangstay-postgres --db-name angiangstay]
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from collections import namedtuple
from typing import Any, Callable

L1, L2, L3, L4, L5 = (
    "Lớp 1 - Định lượng",
    "Lớp 2 - Toàn vẹn",
    "Lớp 3 - Tài chính",
    "Lớp 4 - Hợp lý BI",
    "Lớp 5 - Địa lý GPS",
)
SCHEDULED = "('PENDING_HOLD', 'CONFIRMED', 'COMPLETED')"
HOLIDAY = (
    "(check_in BETWEEN DATE '2026-02-14' AND DATE '2026-02-22' OR check_in BETWEEN DATE '2026-04-30' AND DATE '2026-05-01' "
    "OR (check_in BETWEEN DATE '2026-06-06' AND DATE '2026-06-12' AND zone_code = 'CHAU_DOC'))"
)
DEMO_NOW, VALID_PHONE_SQL = "TIMESTAMP '2026-12-12 21:30:00'", "'^0[35789][0-9]{8}$'"
CheckResult = namedtuple("CheckResult", "layer name passed detail")


def counts(*specs: str) -> str:
    """'bảng' hoặc 'alias=bảng WHERE cond' -> SELECT (SELECT COUNT(*) FROM ...) AS alias, ..."""
    return "SELECT " + ", ".join(
        f"(SELECT COUNT(*) FROM {s.split('=', 1)[1]}) AS {s.split('=', 1)[0]}"
        if "=" in s
        else f"(SELECT COUNT(*) FROM {s}) AS {s}"
        for s in specs
    )


def run_sql_json(sql: str, container: str, db_user: str, db_name: str) -> list[dict[str, Any]]:
    wrapped = f"SELECT COALESCE(json_agg(t), '[]'::json) FROM ({sql.strip().rstrip(';')}) t;"
    cmd = [
        "docker",
        "exec",
        "-i",
        container,
        "psql",
        "-X",
        "-t",
        "-A",
        "-v",
        "ON_ERROR_STOP=1",
        "-U",
        db_user,
        "-d",
        db_name,
    ]
    res = subprocess.run(cmd, input=wrapped.encode("utf-8"), capture_output=True)
    if res.returncode != 0:
        raise RuntimeError(
            f"Lỗi thực thi SQL: {res.stderr.decode('utf-8', errors='replace').strip()}"
        )
    raw = res.stdout.decode("utf-8").strip()
    return json.loads(raw) if raw else []


def _seasonality_ok(revpar: dict[str, float]) -> bool:
    base = revpar.get("5_NGAY_THUONG", 0)
    return base > 0 and all(
        revpar.get(k, 0) > base * m
        for k, m in (
            ("1_TET_2026", 1.4),
            ("2_LE_30_4", 1.3),
            ("3_VIA_BA_CHAU_DOC", 1.4),
            ("4_CUOI_TUAN", 1.2),
        )
    )


def _funnel_ok(sessions: dict[str, int]) -> bool:
    pv = sessions.get("page_view", 0)
    return pv > 0 and all(
        abs(sessions.get(k, 0) * 100.0 / pv - v) <= 0.5
        for k, v in (
            ("homestay_view", 40.0),
            ("select_room", 14.0),
            ("start_checkout", 9.0),
            ("booking_confirmed", 7.0),
        )
    )


def _zero(r: list[dict]) -> bool:
    return all(v == 0 for v in r[0].values())


# (lớp, tiêu chí, SQL, predicate: rows -> bool) — đủ 24 tiêu chí trên 5 lớp kiểm định
CHECKS: list[tuple[str, str, str, Callable[[list[dict]], bool]]] = [
    (
        L1,
        "7 bảng danh mục cốt lõi (4 khu, 12 GPS, 15 Homestay, 40 phòng, 15 tour, 6 blog, 3 voucher)",
        counts(
            "zones",
            "attractions",
            "homestays",
            "rooms=rooms WHERE is_active",
            "experiences=experiences WHERE is_active",
            "blog_posts",
            "vouchers",
        ),
        lambda r: (
            tuple(
                r[0][k]
                for k in (
                    "zones",
                    "attractions",
                    "homestays",
                    "rooms",
                    "experiences",
                    "blog_posts",
                    "vouchers",
                )
            )
            == (4, 12, 15, 40, 15, 6, 3)
        ),
    ),
    (
        L1,
        "13 bảng phụ trợ & giao dịch còn lại đạt ngưỡng (đủ 23/23 bảng không rỗng)",
        counts(
            "users",
            "room_types",
            "pricing_rules",
            "room_locks",
            "affiliates",
            "blog_post_homestays",
            "booking_nights",
            "booking_experiences",
            "payments",
            "payouts",
            "contracts",
            "reviews",
            "email_logs",
            "settled=bookings WHERE NOT is_demo AND status IN ('COMPLETED', 'CANCELLED')",
        ),
        lambda r: (
            r[0]["users"] >= 150
            and r[0]["room_types"] == 30
            and r[0]["pricing_rules"] == 7
            and r[0]["affiliates"] == 4
            and r[0]["blog_post_homestays"] >= 6
            and r[0]["booking_nights"] >= 3500
            and min(r[0]["room_locks"], r[0]["booking_experiences"], r[0]["reviews"]) > 0
            and min(r[0]["payments"], r[0]["payouts"], r[0]["contracts"], r[0]["email_logs"])
            >= r[0]["settled"]
        ),
    ),
    (
        L1,
        "Đơn 02 quý (2.200–2.250 đơn BI) + 20 đơn Demo tháng 12/2026",
        counts(
            "bi=bookings WHERE NOT is_demo",
            "completed=bookings WHERE NOT is_demo AND status = 'COMPLETED'",
            "cancelled=bookings WHERE NOT is_demo AND status = 'CANCELLED'",
            "expired=bookings WHERE NOT is_demo AND status = 'EXPIRED'",
            "demo=bookings WHERE is_demo",
        ),
        lambda r: (
            2200 <= r[0]["bi"] <= 2250
            and r[0]["completed"] == 1850
            and r[0]["cancelled"] == 250
            and 100 <= r[0]["expired"] <= 150
            and r[0]["demo"] == 20
        ),
    ),
    (
        L1,
        "Tracking events BI (50.000–60.000) & Security logs (400)",
        counts("tracking_bi=tracking_events WHERE NOT is_demo", "security_logs"),
        lambda r: 50000 <= r[0]["tracking_bi"] <= 60000 and r[0]["security_logs"] == 400,
    ),
    (
        L1,
        "Đủ 5 loại cảnh báo bảo mật trong vw_dashboard_security_monitor",
        "SELECT event_type, SUM(alert_count) AS total FROM vw_dashboard_security_monitor GROUP BY event_type",
        lambda r: len(r) == 5 and all(int(x["total"]) > 0 for x in r),
    ),
    (
        L2,
        "0 trùng lịch giữa các đơn đặt phòng (bookings <-> bookings)",
        f"""SELECT COUNT(*) AS overlap_pairs FROM bookings b1 JOIN bookings b2 ON b1.id < b2.id AND b1.room_id = b2.room_id
         AND b1.status IN {SCHEDULED} AND b2.status IN {SCHEDULED} AND daterange(b1.check_in, b1.check_out, '[)') && daterange(b2.check_in, b2.check_out, '[)')""",
        _zero,
    ),
    (
        L2,
        "0 xung đột giữa khóa lịch thủ công và đơn phòng (room_locks <-> bookings)",
        f"""SELECT COUNT(*) AS lock_conflicts FROM room_locks rl JOIN bookings b ON b.room_id = rl.room_id AND b.status IN {SCHEDULED}
         AND rl.lock_date >= b.check_in AND rl.lock_date < b.check_out""",
        _zero,
    ),
    (
        L2,
        "Phạm vi ngày Q1–Q2 & Demo (2026) + cách ly 100% is_demo trên View 1/3/4",
        """SELECT
          (SELECT COUNT(*) FROM bookings WHERE NOT is_demo AND (check_in < DATE '2026-01-01' OR check_out > DATE '2026-07-01' OR nights <> (check_out - check_in))) AS bad_period,
          (SELECT COUNT(*) FROM bookings WHERE is_demo AND (check_in < DATE '2026-12-01' OR check_in > DATE '2026-12-31' OR check_out <= check_in OR check_out > DATE '2027-01-05' OR nights <> (check_out - check_in))) AS bad_demo_dates,
          (SELECT COUNT(*) FROM vw_dashboard_daily_occupancy_revpar WHERE stay_date >= DATE '2026-07-01') AS v1_after_q2,
          (SELECT COALESCE(SUM(occupied_room_nights), 0) FROM vw_dashboard_daily_occupancy_revpar) - (SELECT COUNT(*) FROM booking_nights bn JOIN bookings b ON b.id = bn.booking_id WHERE NOT b.is_demo AND b.status = 'COMPLETED') AS v1_nights_diff,
          (SELECT COALESCE(SUM(room_revenue), 0) FROM vw_dashboard_daily_occupancy_revpar) - (SELECT COALESCE(SUM(bn.night_price), 0) FROM booking_nights bn JOIN bookings b ON b.id = bn.booking_id WHERE NOT b.is_demo AND b.status = 'COMPLETED') AS v1_rev_diff,
          (SELECT COALESCE(SUM(event_count), 0) FROM vw_dashboard_conversion_funnel) - (SELECT COUNT(*) FROM tracking_events te LEFT JOIN bookings b ON b.id = te.booking_id WHERE NOT te.is_demo AND (b.id IS NULL OR NOT b.is_demo)) AS v3_events_diff,
          (SELECT COUNT(*) FROM vw_dashboard_escrow_financials v JOIN bookings b ON b.id = v.booking_id WHERE b.is_demo) AS v4_demo_leak""",
        _zero,
    ),
    (
        L2,
        "Khớp tuyệt đối vouchers.used_count (EXPIRED nhả lượt) & homestays.avg_rating (Trigger V3)",
        """SELECT
          (SELECT COUNT(*) FROM vouchers v WHERE v.used_count > v.usage_limit OR v.used_count <> (SELECT COUNT(*) FROM bookings b WHERE b.voucher_id = v.id AND b.status <> 'EXPIRED')) AS voucher_mismatch,
          (SELECT COUNT(*) FROM homestays h WHERE h.review_count <> (SELECT COUNT(*) FROM reviews r WHERE r.homestay_id = h.id)
             OR h.avg_rating <> COALESCE((SELECT ROUND(AVG(r.rating)::numeric, 2) FROM reviews r WHERE r.homestay_id = h.id), 0.00)) AS rating_mismatch""",
        _zero,
    ),
    (
        L2,
        "0 đơn, tracking hoặc security log xảy ra trước khi tài khoản được tạo",
        counts(
            "booking_before_user=bookings b JOIN users u ON u.id = b.user_id WHERE b.created_at < u.created_at",
            "tracking_before_user=tracking_events te JOIN users u ON u.id = te.user_id WHERE te.event_time < u.created_at",
            "security_before_user=security_logs sl JOIN users u ON u.id = sl.user_id WHERE sl.created_at < u.created_at",
        ),
        _zero,
    ),
    (
        L2,
        "20 đơn Demo có timeline hợp lý (không COMPLETED/created/email/review tương lai, PENDING_HOLD còn hạn)",
        counts(
            "completed_future_out=bookings WHERE is_demo AND status = 'COMPLETED' AND check_out > DATE '2026-12-12'",
            f"future_created=bookings WHERE is_demo AND created_at > {DEMO_NOW}",
            f"expired_holds=bookings WHERE is_demo AND status = 'PENDING_HOLD' AND hold_expires_at < {DEMO_NOW}",
            f"future_emails=email_logs e JOIN bookings b ON b.id = e.booking_id WHERE b.is_demo AND e.sent_at > {DEMO_NOW}",
            f"future_reviews=reviews r JOIN bookings b ON b.id = r.booking_id WHERE b.is_demo AND r.created_at > {DEMO_NOW}",
        ),
        _zero,
    ),
    (
        L2,
        "Mọi user có SĐT di động VN hợp lệ (^0[35789]\\d{8}$) và 0 SĐT trùng (UNIQUE users.phone, issue #55)",
        f"SELECT COUNT(*) AS users, COUNT(*) FILTER (WHERE phone !~ {VALID_PHONE_SQL}) AS invalid_phones, COUNT(*) - COUNT(DISTINCT phone) AS duplicate_phones FROM users",
        lambda r: (
            r[0]["users"] > 0 and r[0]["invalid_phones"] == 0 and r[0]["duplicate_phones"] == 0
        ),
    ),
    (
        L2,
        "15 Homestay có đủ address, description, thumbnail_url & gallery_urls dạng JSON array (V5, issue #51)",
        """SELECT COUNT(*) AS homestays,
         COUNT(*) FILTER (WHERE COALESCE(address, '') = '' OR COALESCE(description, '') = '' OR COALESCE(thumbnail_url, '') !~ '^(https?://|/)') AS missing_text,
         COUNT(*) FILTER (WHERE gallery_urls IS NULL OR jsonb_typeof(gallery_urls::jsonb) <> 'array' OR jsonb_array_length(gallery_urls::jsonb) = 0) AS bad_gallery
         FROM homestays WHERE id <= 15""",
        lambda r: (
            r[0]["homestays"] == 15 and r[0]["missing_text"] == 0 and r[0]["bad_gallery"] == 0
        ),
    ),
    (
        L3,
        "100% đơn khớp tổng tiền đêm, tổng trải nghiệm và total_amount",
        """SELECT COUNT(*) AS booking_math_errors FROM bookings b
        WHERE b.room_revenue <> COALESCE((SELECT SUM(bn.night_price) FROM booking_nights bn WHERE bn.booking_id = b.id), 0)
           OR b.experience_revenue <> COALESCE((SELECT SUM(be.subtotal) FROM booking_experiences be WHERE be.booking_id = b.id), 0)
           OR b.total_amount <> (b.room_revenue + b.experience_revenue - b.voucher_discount)""",
        _zero,
    ),
    (
        L3,
        "Đối soát bảng gốc payments, payouts (85/15) & trần Voucher <= 15% tiền phòng",
        counts(
            "bad_payment_amounts=payments p JOIN bookings b ON b.id = p.booking_id WHERE p.status IN ('PAID', 'REFUNDED') AND p.amount <> b.total_amount",
            "bad_payout_splits=payouts WHERE host_amount < 0 OR platform_commission < 0 OR (host_amount + platform_commission) <> base_room_amount",
            "voucher_over_cap=bookings WHERE voucher_discount > (room_revenue - ROUND(room_revenue * 0.85, 0))",
        ),
        _zero,
    ),
    (
        L3,
        "100% đơn cân bằng Escrow lệch 0 VNĐ & Sàn không lỗ (platform_net_revenue >= 0)",
        """SELECT COUNT(*) FILTER (WHERE escrow_balance_diff <> 0) AS unbalanced_rows, COUNT(*) FILTER (WHERE platform_net_revenue < 0) AS negative_platform_rows,
         COALESCE(MIN(platform_net_revenue), 0) AS min_platform_net, COALESCE(SUM(platform_net_revenue), 0) AS total_platform_net FROM vw_dashboard_escrow_financials""",
        lambda r: r[0]["unbalanced_rows"] == 0 and r[0]["negative_platform_rows"] == 0,
    ),
    (
        L3,
        "Khớp chéo doanh thu giữa View 1 = View 2 = View 4 (từng đồng)",
        """SELECT (SELECT COALESCE(SUM(room_revenue), 0) FROM vw_dashboard_daily_occupancy_revpar) AS v1_room,
         (SELECT COALESCE(SUM(completed_room_revenue), 0) FROM vw_dashboard_zone_summary) AS v2_room,
         (SELECT COALESCE(SUM(room_revenue), 0) FROM vw_dashboard_escrow_financials WHERE booking_status = 'COMPLETED') AS v4_room,
         (SELECT COALESCE(SUM(gmv), 0) FROM vw_dashboard_zone_summary) AS v2_gmv,
         (SELECT COALESCE(SUM(gmv), 0) FROM vw_dashboard_escrow_financials WHERE booking_status = 'COMPLETED') AS v4_gmv""",
        lambda r: (
            r[0]["v1_room"] == r[0]["v2_room"] == r[0]["v4_room"]
            and r[0]["v2_gmv"] == r[0]["v4_gmv"]
        ),
    ),
    (
        L4,
        "Công suất phòng toàn hệ thống đạt mục tiêu ~56% (54%–58%)",
        """SELECT COUNT(DISTINCT stay_date) AS active_days, COALESCE(SUM(occupied_room_nights), 0) AS occupied_nights,
         ROUND(COALESCE(SUM(occupied_room_nights), 0)::numeric * 100.0 / (40 * 181), 2) AS occupancy_pct,
         COALESCE(ROUND(SUM(room_revenue)::numeric / NULLIF(SUM(occupied_room_nights), 0), 0), 0) AS adr_vnd,
         ROUND(COALESCE(SUM(room_revenue), 0)::numeric / (40 * 181), 0) AS revpar_vnd FROM vw_dashboard_daily_occupancy_revpar""",
        lambda r: 54.0 <= float(r[0]["occupancy_pct"]) <= 58.0 and r[0]["active_days"] == 181,
    ),
    (
        L4,
        "Đỉnh mùa vụ (Tết, 30/04–01/05, Vía Bà Châu Đốc, Cuối tuần) có RevPAR vượt rõ rệt Ngày thường",
        """WITH daily AS (SELECT stay_date, occupied_room_nights, available_rooms_in_zone, room_revenue,
          CASE WHEN stay_date BETWEEN DATE '2026-02-14' AND DATE '2026-02-22' THEN '1_TET_2026'
               WHEN stay_date BETWEEN DATE '2026-04-30' AND DATE '2026-05-01' THEN '2_LE_30_4'
               WHEN stay_date BETWEEN DATE '2026-06-06' AND DATE '2026-06-12' AND zone_code = 'CHAU_DOC' THEN '3_VIA_BA_CHAU_DOC'
               WHEN EXTRACT(ISODOW FROM stay_date) IN (5, 6) THEN '4_CUOI_TUAN' ELSE '5_NGAY_THUONG' END AS season_bucket
          FROM vw_dashboard_daily_occupancy_revpar)
        SELECT season_bucket, ROUND(SUM(occupied_room_nights)::numeric * 100.0 / NULLIF(SUM(available_rooms_in_zone), 0), 2) AS occ_pct,
          ROUND(SUM(room_revenue)::numeric / NULLIF(SUM(occupied_room_nights), 0), 0) AS adr_vnd,
          ROUND(SUM(room_revenue)::numeric / NULLIF(SUM(available_rooms_in_zone), 0), 0) AS revpar_vnd
        FROM daily GROUP BY season_bucket ORDER BY season_bucket""",
        lambda r: _seasonality_ok({x["season_bucket"]: float(x["revpar_vnd"]) for x in r}),
    ),
    (
        L4,
        "Lead time đặt sớm dịp Lễ cao hơn Ngày thường (>= 1.5 lần)",
        f"""SELECT ROUND(AVG(lead_time_days) FILTER (WHERE {HOLIDAY})::numeric, 1) AS holiday_lead_days,
         ROUND(AVG(lead_time_days) FILTER (WHERE NOT {HOLIDAY})::numeric, 1) AS normal_lead_days
         FROM vw_dashboard_escrow_financials WHERE booking_status = 'COMPLETED'""",
        lambda r: (
            None not in r[0].values()
            and float(r[0]["holiday_lead_days"]) > float(r[0]["normal_lead_days"]) * 1.5
        ),
    ),
    (
        L4,
        "Tỷ lệ phễu chuyển đổi đạt chuẩn 100% – 40% – 14% – 9% – 7%",
        "SELECT event_name, SUM(unique_sessions) AS sessions FROM vw_dashboard_conversion_funnel GROUP BY event_name",
        lambda r: _funnel_ok({x["event_name"]: int(x["sessions"]) for x in r}),
    ),
    (
        L4,
        "100% tracking_events sinh ngược thỏa event_time <= created_at & khớp user_id/is_demo",
        """SELECT COUNT(*) AS bad_tracking_links FROM tracking_events te JOIN bookings b ON b.id = te.booking_id
        WHERE te.event_time > b.created_at OR te.user_id IS DISTINCT FROM b.user_id OR te.is_demo <> b.is_demo""",
        _zero,
    ),
    (
        L4,
        "Phân bổ đơn Affiliate tỷ lệ thuận với click_count (CVR hợp lý 0.5%–4.0%)",
        """SELECT a.code, a.click_count, COUNT(b.id) AS booking_count, ROUND(COUNT(b.id)::numeric * 100.0 / NULLIF(a.click_count, 0), 2) AS cvr_pct
        FROM affiliates a LEFT JOIN bookings b ON b.affiliate_id = a.id GROUP BY a.id, a.code, a.click_count ORDER BY a.click_count DESC""",
        lambda r: (
            len(r) == 4
            and int(r[0]["booking_count"]) > int(r[-1]["booking_count"]) * 3
            and all(0.5 <= float(x["cvr_pct"]) <= 4.0 for x in r if x["cvr_pct"] is not None)
        ),
    ),
    (
        L5,
        "100% GPS nằm trong tỉnh An Giang & khoảng cách Haversine cùng phân khu hợp lý (<= 20 km)",
        """SELECT (SELECT COUNT(*) FROM homestays WHERE lat NOT BETWEEN 10.18 AND 10.96 OR lng NOT BETWEEN 104.78 AND 105.58)
           + (SELECT COUNT(*) FROM attractions WHERE lat NOT BETWEEN 10.18 AND 10.96 OR lng NOT BETWEEN 104.78 AND 105.58) AS bad_gps,
         COUNT(*) AS pair_count, MIN(fn_haversine_km(h.lat, h.lng, a.lat, a.lng)) AS min_km,
         ROUND(AVG(fn_haversine_km(h.lat, h.lng, a.lat, a.lng))::numeric, 2) AS avg_km, MAX(fn_haversine_km(h.lat, h.lng, a.lat, a.lng)) AS max_km
         FROM homestays h JOIN attractions a ON a.zone_id = h.zone_id""",
        lambda r: (
            r[0]["bad_gps"] == 0
            and r[0]["pair_count"] > 0
            and r[0]["max_km"] is not None
            and float(r[0]["max_km"]) <= 20.0
        ),
    ),
]


def validate_database(container: str, db_user: str, db_name: str) -> list[CheckResult]:
    results = []
    for layer, name, sql, ok in CHECKS:
        try:
            rows = run_sql_json(sql, container, db_user, db_name)
            detail = " | ".join(", ".join(f"{k}={v}" for k, v in row.items()) for row in rows[:8])
            results.append(CheckResult(layer, name, bool(ok(rows)), detail))
        except Exception as exc:  # noqa: BLE001
            results.append(CheckResult(layer, name, False, f"{type(exc).__name__}: {exc}"))
    return results


def main() -> None:
    ap = argparse.ArgumentParser(description="Kiểm định chất lượng dữ liệu 5 lớp cho AnGiangStay")
    ap.add_argument("--container", default="angiangstay-postgres")
    ap.add_argument("--db-user", default=os.getenv("DB_USERNAME", "angiangstay"))
    ap.add_argument("--db-name", default=os.getenv("DB_NAME", "angiangstay"))
    args = ap.parse_args()
    results = validate_database(args.container, args.db_user, args.db_name)
    passed = sum(r.passed for r in results)
    print(
        f"{'=' * 88}\nBÁO CÁO KIỂM ĐỊNH CHẤT LƯỢNG DỮ LIỆU ANGIANGSTAY ({passed}/{len(results)} PASS)\n{'=' * 88}"
    )
    for i, r in enumerate(results, 1):
        print(
            f"[{'PASS' if r.passed else 'FAIL'}] {i:02d}. ({r.layer}) {r.name}\n       -> {r.detail}"
        )
    if passed != len(results):
        print(f"[FAILED] Có {len(results) - passed} tiêu chí chưa đạt!")
        sys.exit(1)
    print("[SUCCESS] 100% tiêu chí kiểm định ĐẠT CHUẨN!")


if __name__ == "__main__":
    main()
