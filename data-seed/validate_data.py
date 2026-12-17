"""Kiểm định tính toàn vẹn Danh mục thực tế An Giang & Zero-Mock-Data trên PostgreSQL 16.

Cách chạy:
    python3 data-seed/validate_data.py
    python3 data-seed/validate_data.py --container angiangstay-postgres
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
    wrapped = f"SELECT COALESCE(json_agg(t), '[]'::json) FROM ({sql.strip().rstrip(';')}) t;"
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


def validate_database(container: str, db_user: str, db_name: str) -> list[CheckResult]:
    q = lambda sql: run_sql_json(sql, container, db_user, db_name)  # noqa: E731
    results: list[CheckResult] = []

    def record(layer: str, name: str, cond: bool, detail: str) -> None:
        results.append(CheckResult(layer=layer, name=name, passed=bool(cond), detail=detail))

    counts = q("""
        SELECT
            (SELECT COUNT(*) FROM users) AS users,
            (SELECT COUNT(*) FROM users WHERE role = 'CUSTOMER') AS customers,
            (SELECT COUNT(*) FROM zones) AS zones,
            (SELECT COUNT(*) FROM attractions) AS attractions,
            (SELECT COUNT(*) FROM homestays WHERE approval_status = 'APPROVED') AS homestays,
            (SELECT COUNT(*) FROM room_types) AS room_types,
            (SELECT COUNT(*) FROM rooms WHERE is_active = TRUE) AS rooms,
            (SELECT COUNT(*) FROM pricing_rules) AS pricing_rules,
            (SELECT COUNT(*) FROM experiences WHERE is_active = TRUE) AS experiences,
            (SELECT COUNT(*) FROM vouchers) AS vouchers,
            (SELECT COUNT(*) FROM blog_posts) AS blog_posts,
            (SELECT COUNT(*) FROM blog_post_homestays) AS blog_post_homestays,
            (SELECT COUNT(*) FROM affiliates) AS affiliates,
            (SELECT COUNT(*) FROM bookings WHERE is_demo = TRUE) AS bookings_demo,
            (SELECT COUNT(*) FROM reviews) AS reviews
    """)[0]

    record(
        "Danh mục nền tảng",
        "Đủ 4 phân khu, 12 danh thắng, 15 Homestay thật, 30 hạng phòng, 40 phòng, 15 trải nghiệm, 6 bài viết, 3 voucher",
        (
            counts["zones"] == 4
            and counts["attractions"] == 12
            and counts["homestays"] == 15
            and counts["room_types"] == 30
            and counts["rooms"] == 40
            and counts["experiences"] == 15
            and counts["blog_posts"] == 6
            and counts["blog_post_homestays"] == 22
            and counts["vouchers"] == 3
        ),
        json.dumps(counts, ensure_ascii=False),
    )

    record(
        "Zero Mock Data",
        "Không có đơn is_demo = TRUE và không có bảng affiliates dư thừa",
        counts["bookings_demo"] == 0 and counts["affiliates"] == 0,
        f"bookings_demo={counts['bookings_demo']}, affiliates={counts['affiliates']}",
    )

    out_of_bounds = q("""
        SELECT name, lat, lng
        FROM (
            SELECT name, lat, lng FROM homestays
            UNION ALL
            SELECT name, lat, lng FROM attractions
        ) g
        WHERE lat NOT BETWEEN 10.25 AND 10.95
           OR lng NOT BETWEEN 104.85 AND 105.60
    """)
    record(
        "Địa lý GPS An Giang",
        "100% tọa độ Homestay & Điểm tham quan nằm trong địa phận tỉnh An Giang",
        len(out_of_bounds) == 0,
        f"out_of_bounds={len(out_of_bounds)}",
    )

    views_ok = q("SELECT zone_code, total_homestays, total_rooms FROM vw_dashboard_zone_summary ORDER BY zone_code")
    record(
        "BI Views",
        "SQL Analytical Views (V3/V4) truy vấn ổn định trên dữ liệu sạch",
        len(views_ok) == 4 and sum(r["total_rooms"] for r in views_ok) == 40,
        f"zones={len(views_ok)}, total_rooms={sum(r['total_rooms'] for r in views_ok)}",
    )

    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Kiểm định danh mục thực tế ThatSon Trails")
    parser.add_argument("--container", default="angiangstay-postgres")
    args = parser.parse_args()

    db_user = os.getenv("DB_USERNAME", "angiangstay")
    db_name = os.getenv("DB_NAME", "angiangstay")

    results = validate_database(args.container, db_user, db_name)
    passed = sum(1 for r in results if r.passed)
    for r in results:
        tag = "PASS" if r.passed else "FAIL"
        print(f"[{tag}] {r.layer} | {r.name} — {r.detail}")
    print(f"\nTổng kết: {passed}/{len(results)} PASS")
    sys.exit(0 if passed == len(results) else 1)


if __name__ == "__main__":
    main()
