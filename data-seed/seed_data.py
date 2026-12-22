"""Sinh dữ liệu 23 bảng AnGiangStay (PostgreSQL 16) theo business_rules.py. Cùng --seed => cùng dữ liệu.
Danh mục tĩnh (15 Homestay + media V5, blog, nhận xét, tên...) nằm trong catalog.json.

    python data-seed/seed_data.py                        # xuất output/seed_data.sql + seed_summary.json
    python data-seed/seed_data.py --load-db --yes-wipe   # nạp vào Postgres container (chặn khi SPRING_PROFILES_ACTIVE=prod)
    python data-seed/seed_data.py --no-media             # bỏ 4 cột V5 của homestays (DB chỉ tới V4)
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import random
import re
import subprocess
import sys
from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta
from decimal import Decimal as D
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from business_rules import (  # noqa: E402
    VALID_ZONES,
    ExperienceItem,
    VN_TZ,
    Voucher,
    VoucherValidationError,
    assert_escrow_balanced,
    calculate_booking_quote,
    get_checkin_deadline,
    get_noshow_threshold,
    settle_cancelled_booking,
    settle_completed_booking,
    validate_and_apply_voucher,
)

RANDOM_SEED = 20260101
PERIOD_START, PERIOD_END, MAX_CHECKOUT = (
    date(2026, 1, 1),
    date(2026, 6, 30),
    date(2026, 7, 1),
)  # 181 ngày
DEMO_PASSWORD_BCRYPT = (
    "$2a$10$z4xCiEK6j7S9lzwnh3q0KuW.ugmfp6TCKYI9JEA3ibc0CxTPyuHqi"  # mật khẩu demo xem README.md
)
TARGET_COMPLETED, TARGET_CANCELLED, TARGET_EXPIRED, TARGET_SECURITY_LOGS, TARGET_SESSIONS = (
    1850,
    250,
    120,
    400,
    30000,
)
PHONE_RE = re.compile(r"^0[35789]\d{8}$")  # SĐT di động VN 10 số, khớp UNIQUE users.phone (V6)
MEDIA_COLS = ("address", "description", "thumbnail_url", "gallery_urls")  # homestays (V5)
FUNNEL_STEPS = ["page_view", "homestay_view", "select_room", "start_checkout", "booking_confirmed"]
INSERT_ORDER = [
    "users",
    "zones",
    "attractions",
    "homestays",
    "room_types",
    "rooms",
    "pricing_rules",
    "experiences",
    "vouchers",
    "affiliates",
    "bookings",
    "room_locks",
    "booking_nights",
    "booking_experiences",
    "payments",
    "payouts",
    "contracts",
    "blog_posts",
    "blog_post_homestays",
    "reviews",
    "email_logs",
    "tracking_events",
    "security_logs",
]

CATALOG = json.loads((HERE / "catalog.json").read_text(encoding="utf-8"))
ZONES, ATTRACTIONS, EXPERIENCES, VOUCHERS, AFFILIATES = (
    CATALOG[k] for k in ("zones", "attractions", "experiences", "vouchers", "affiliates")
)
UTM_CHOICES, DEVICE_CHOICES, SECURITY_PLAN, LOCK_REASONS = (
    CATALOG[k] for k in ("utm_choices", "device_choices", "security_plan", "lock_reasons")
)
HOST_NAMES, LAST_NAMES, MIDDLE_NAMES, FIRST_NAMES = (
    CATALOG[k] for k in ("host_names", "last_names", "middle_names", "first_names")
)
ZONE_CODE_BY_ID = {z[0]: z[1] for z in ZONES}
DEMO_PLAN = [
    (
        st,
        d,
        c if isinstance(c, int) else datetime.fromisoformat(c),
        tier,
        ns,
        canc and datetime.fromisoformat(canc),
    )
    for st, d, c, tier, ns, canc in CATALOG["demo_plan"]
]


def vn(y: int, m: int, d: int, h: int = 0, mi: int = 0, s: int = 0) -> datetime:
    return datetime(y, m, d, h, mi, s, tzinfo=VN_TZ)


DEMO_NOW = vn(2026, 12, 12, 21, 30)  # mốc tham chiếu 20 đơn Demo tháng 12/2026


def pick_review_comment(rng: random.Random, rating: int, zone_code: str) -> str:
    pool = CATALOG["review_comments"][str(rating)]
    ok = [
        t
        for t in pool
        if not any(
            kw in t for z, kws in CATALOG["zone_keywords"].items() if z != zone_code for kw in kws
        )
    ]
    return rng.choice(ok or pool)


def weighted_choice(rng: random.Random, items: list) -> Any:
    return rng.choices(items, weights=[x[-1] for x in items], k=1)[0]


def seasonal_weight(d: date, zone_code: str) -> float:
    w = 1.45 if d.weekday() in (4, 5) else 1.0
    for start, end, mult in (
        (date(2026, 2, 16), date(2026, 2, 19), 2.40),
        (date(2026, 2, 14), date(2026, 2, 22), 1.85),
        (date(2026, 4, 30), date(2026, 5, 2), 2.10),
        (date(2026, 6, 6), date(2026, 6, 12), 2.50 if zone_code == "CHAU_DOC" else 1.55),
    ):
        if start <= d <= end:
            return w * mult
    return w * (1.25 if d.month == 6 else 1.50 if d.month == 1 and d.day <= 4 else 1.0)


def is_holiday(d: date, zone_code: str) -> bool:
    return (
        date(2026, 2, 14) <= d <= date(2026, 2, 22)
        or date(2026, 4, 30) <= d <= date(2026, 5, 1)
        or (date(2026, 6, 6) <= d <= date(2026, 6, 12) and zone_code == "CHAU_DOC")
    )


def sql_val(v: Any) -> str:
    if v is None or isinstance(v, bool):
        return "NULL" if v is None else str(v).upper()
    if isinstance(v, (int, D)):
        return str(v)
    if isinstance(v, (date, datetime)):
        return f"'{(v.astimezone(VN_TZ).replace(tzinfo=None) if v.tzinfo else v).strftime('%Y-%m-%d %H:%M:%S') if isinstance(v, datetime) else v.isoformat()}'"
    return "'" + str(v).replace("'", "''") + "'"


def rows(cols: str, data: list, decimals: tuple = ()) -> list[dict[str, Any]]:
    return [
        {
            k: D(v) if k in decimals else date.fromisoformat(v) if k.endswith("_date") else v
            for k, v in zip(cols.split(), r)
        }
        for r in data
    ]


def build_users(rng: random.Random) -> list[dict[str, Any]]:
    """160 tài khoản (1 ADMIN, 15 HOST, 144 CUSTOMER gồm 4 Affiliate), SĐT di động VN hợp lệ và DUY NHẤT."""
    used: set[str] = set()

    def phone(n: int) -> str:
        n %= 10**8
        while f"09{n:08d}" in used:
            n = (n + 1) % 10**8
        used.add(f"09{n:08d}")
        return f"09{n:08d}"

    def user(
        uid: int, email: str, name: str, ph: str, role: str, created: datetime, locked: bool = False
    ) -> dict[str, Any]:
        return dict(
            id=uid,
            email=email,
            password_hash=DEMO_PASSWORD_BCRYPT,
            full_name=name,
            phone=ph,
            role=role,
            token_version=1,
            is_locked=locked,
            failed_login_count=5 if locked else 0,
            locked_until=vn(2026, 6, 25, 23, 59) if locked else None,
            created_at=created,
        )

    users = [
        user(
            1,
            "admin@angiangstay.vn",
            "Quản Trị Viên AnGiangStay",
            phone(9000001),
            "ADMIN",
            vn(2025, 11, 1, 8),
        )
    ]
    users += [
        user(
            1 + i,
            f"host{i:02d}@angiangstay.vn",
            name,
            phone(18100000 + i * 137),
            "HOST",
            vn(2025, 11, 10 + i % 15, 9),
        )
        for i, name in enumerate(HOST_NAMES, 1)
    ]
    users += [
        user(uid, email, name, phone(9112200 + uid - 16), "CUSTOMER", vn(2025, 12, 1, 10))
        for _, uid, _, _, _, _, email, name in AFFILIATES
    ]
    for i in range(1, 141):
        name = f"{rng.choice(LAST_NAMES)} {rng.choice(MIDDLE_NAMES)} {rng.choice(FIRST_NAMES)}"
        created = vn(2025, 12, 1, 8) + timedelta(
            days=rng.randint(0, 160), hours=rng.randint(0, 14), minutes=rng.randint(0, 59)
        )
        users.append(
            user(
                20 + i,
                f"khach{i:03d}@angiangstay.vn",
                name,
                phone(rng.randint(10000000, 99999999)),
                "CUSTOMER",
                created,
                i >= 138,
            )
        )
    return users


def build_catalog_tables() -> dict[str, Any]:
    homestays, room_types, rooms, room_meta = [], [], [], {}
    for h in CATALOG["homestays"]:
        homestays.append(
            dict(
                id=h["id"],
                zone_id=h["zone_id"],
                host_id=h["host_id"],
                name=h["name"],
                slug=h["slug"],
                lat=D(h["lat"]),
                lng=D(h["lng"]),
                approval_status="APPROVED",
                avg_rating=D("0.00"),
                review_count=0,
                address=h["address"],
                description=h["description"],
                thumbnail_url=h["thumbnail_url"],
                gallery_urls=json.dumps(h["gallery_urls"], ensure_ascii=False),
            )
        )
        seq = 0
        for rt in h["room_types"]:
            rt_id = len(room_types) + 1
            room_types.append(
                dict(
                    id=rt_id,
                    homestay_id=h["id"],
                    name=rt["name"],
                    base_price=D(rt["base_price"]),
                    max_guests=rt["max_guests"],
                    amenities=rt["amenities"],
                )
            )
            for _ in range(rt["rooms"]):
                room_id, seq = len(rooms) + 1, seq + 1
                rooms.append(
                    dict(
                        id=room_id,
                        room_type_id=rt_id,
                        room_code=f"P{h['id']:02d}{seq:02d}",
                        is_active=True,
                        created_at=vn(2025, 12, 1, 8),
                    )
                )
                room_meta[room_id] = dict(
                    homestay_id=h["id"],
                    host_id=h["host_id"],
                    zone_id=h["zone_id"],
                    zone_code=ZONE_CODE_BY_ID[h["zone_id"]],
                    base_price=D(rt["base_price"]),
                    max_guests=rt["max_guests"],
                )
    assert len(homestays) == 15 and len(rooms) == 40
    blogs = CATALOG["blog_posts"]
    return dict(
        zones=rows("id code name center_lat center_lng", ZONES, ("center_lat", "center_lng")),
        attractions=rows("id zone_id name category lat lng", ATTRACTIONS, ("lat", "lng")),
        homestays=homestays,
        room_types=room_types,
        rooms=rooms,
        room_meta=room_meta,
        pricing_rules=rows(
            "id zone_id rule_name priority start_date end_date multiplier",
            CATALOG["pricing_rules"],
            ("multiplier",),
        ),
        experiences=[
            {**e, "margin_rate": D("0.20"), "is_active": True}
            for e in rows("id zone_id name price partner_name", EXPERIENCES, ("price",))
        ],
        vouchers={
            v["id"]: {
                **v,
                "used_count": 0,
                "valid_from": vn(2025, 1, 1),
                "valid_to": vn(2027, 12, 31, 23, 59, 59),
            }
            for v in rows(
                "id code discount_type discount_value min_order usage_limit",
                VOUCHERS,
                ("discount_value", "min_order"),
            )
        },
        affiliates=rows("id user_id code channel click_count", AFFILIATES),
        blog_posts=[
            {
                k: b[k]
                for k in ("id", "author_id", "slug", "title", "meta_desc", "content", "view_count")
            }
            for b in blogs
        ],
        blog_post_homestays=[
            dict(blog_post_id=b["id"], homestay_id=hid) for b in blogs for hid in b["homestay_ids"]
        ],
    )


def schedule_completed(
    rng: random.Random, room_meta: dict, all_days: list[date], day_weights: dict
) -> tuple[list, dict]:
    """Xếp 1.850 đơn COMPLETED không trùng phòng theo mùa vụ (công suất ~56%)."""
    occupied: dict[int, set[date]] = {r: set() for r in room_meta}
    slots, room_ids, attempts = [], list(room_meta), 0
    while len(slots) < TARGET_COMPLETED and attempts < 180000:
        attempts += 1
        r_id = rng.choice(room_ids)
        check_in = rng.choices(all_days, weights=day_weights[room_meta[r_id]["zone_code"]], k=1)[0]
        nights = min(
            int(weighted_choice(rng, [(1, 0.17), (2, 0.38), (3, 0.35), (4, 0.10)])[0]),
            (MAX_CHECKOUT - check_in).days,
        )
        stay = [check_in + timedelta(days=k) for k in range(nights)]
        if nights > 0 and not any(d in occupied[r_id] for d in stay):
            occupied[r_id].update(stay)
            slots.append((r_id, check_in, nights))
    assert len(slots) == TARGET_COMPLETED, (
        f"Chỉ xếp được {len(slots)}/{TARGET_COMPLETED} đơn COMPLETED"
    )
    return slots, occupied


def generate_all_data(seed: int = RANDOM_SEED) -> dict[str, Any]:
    """Sinh dữ liệu nhất quán 23 bảng. RNG riêng cho review/affiliate để không lệch chuỗi bookings/GMV."""
    rng, review_rng, aff_rng = (
        random.Random(seed),
        random.Random(seed + 7777),
        random.Random(seed + 8888),
    )
    users, cat = build_users(rng), build_catalog_tables()
    customer_ids = [u["id"] for u in users if u["role"] == "CUSTOMER"]
    room_meta, vouchers = cat["room_meta"], cat["vouchers"]
    exp_by_zone: dict[int, list] = defaultdict(list)
    for e in cat["experiences"]:
        exp_by_zone[e["zone_id"]].append(e)
    aff_ids, aff_weights, aff_utm = (
        [a["id"] for a in cat["affiliates"]],
        [a["click_count"] for a in cat["affiliates"]],
        {a[0]: (a[3], a[5]) for a in AFFILIATES},
    )
    all_days = [
        PERIOD_START + timedelta(days=i) for i in range((PERIOD_END - PERIOD_START).days + 1)
    ]
    day_weights = {z: [seasonal_weight(d, z) for d in all_days] for z in VALID_ZONES}
    slots, occupied = schedule_completed(rng, room_meta, all_days, day_weights)
    all_room_ids = list(room_meta)

    T: dict[str, list] = {
        k: []
        for k in (
            "bookings",
            "booking_nights",
            "booking_experiences",
            "payments",
            "payouts",
            "contracts",
            "reviews",
            "email_logs",
            "room_locks",
            "tracking_events",
            "security_logs",
        )
    }
    track_meta: list[tuple] = []

    def add(table: str, **row: Any) -> int:
        row_id = len(T[table]) + 1
        T[table].append({"id": row_id, **row})
        return row_id

    def voucher_of(vid: int) -> Voucher:
        return Voucher(**{k: v for k, v in vouchers[vid].items() if k != "id"})

    def try_pick_voucher(room_rev: D, exp_rev: D, now: datetime) -> int | None:
        if rng.random() > 0.28:
            return None
        order = [1, 2, 3]
        rng.shuffle(order)
        for vid in order:
            if vouchers[vid]["used_count"] < vouchers[vid]["usage_limit"]:
                try:
                    validate_and_apply_voucher(voucher_of(vid), room_rev, exp_rev, now=now)
                    return vid
                except VoucherValidationError:
                    pass
        return None

    def pick_experiences(zone_id: int, guests: int) -> list[ExperienceItem]:
        if rng.random() > 0.36:
            return []
        pool = exp_by_zone[zone_id]
        chosen = rng.sample(pool, k=1 if rng.random() < 0.78 else min(2, len(pool)))
        return [
            ExperienceItem(
                e["id"], max(1, min(guests, rng.randint(1, guests))), e["price"], e["margin_rate"]
            )
            for e in chosen
        ]

    def register_booking(
        r_id: int,
        check_in: date,
        nights: int,
        status: str,
        is_demo: bool = False,
        cancel_tier: str | None = None,
        is_noshow: bool = False,
        demo_created: datetime | None = None,
        demo_cancelled: datetime | None = None,
    ) -> None:
        meta, check_out = room_meta[r_id], check_in + timedelta(days=nights)
        user_id, guests = rng.choice(customer_ids), rng.randint(1, meta["max_guests"])
        lead = (
            rng.randint(2, 10)
            if is_demo
            else (
                rng.randint(10, 35)
                if is_holiday(check_in, meta["zone_code"])
                else rng.randint(2, 16)
            )
        )
        created = datetime.combine(
            check_in - timedelta(days=lead),
            time(rng.randint(7, 22), rng.randint(0, 59), rng.randint(0, 59)),
            tzinfo=VN_TZ,
        )
        if not is_demo and created < vn(2025, 12, 1):
            created = vn(2025, 12, 1, rng.randint(8, 20), rng.randint(0, 59))
        if is_demo and demo_created is not None:
            created = demo_created
        hold_expires, exp_items = (
            created + timedelta(minutes=15),
            pick_experiences(meta["zone_id"], guests),
        )
        q_args = dict(
            base_price=meta["base_price"],
            zone_code=meta["zone_code"],
            check_in=check_in,
            check_out=check_out,
            experiences=exp_items,
            now=created,
        )
        base = calculate_booking_quote(voucher=None, **q_args)
        vid = (
            try_pick_voucher(base.room_revenue, base.experience_revenue, created)
            if created >= vn(2026, 1, 1)
            else None
        )
        quote = calculate_booking_quote(voucher=voucher_of(vid) if vid else None, **q_args)
        if vid and status != "EXPIRED":  # EXPIRED nhả lượt, trạng thái khác giữ lượt
            vouchers[vid]["used_count"] += 1
        affiliate_id = (
            (rng.randrange(4), aff_rng.choices(aff_ids, weights=aff_weights, k=1)[0])[1]
            if rng.random() < 0.22
            else None
        )
        checked_in = checked_out = checked_by = cancelled_at = refund_rate = refund_amount = (
            settlement
        ) = None
        if status == "COMPLETED":
            checked_in = datetime.combine(
                check_in, time(rng.randint(14, 17), rng.randint(0, 59)), tzinfo=VN_TZ
            )
            checked_out = datetime.combine(
                check_out, time(rng.randint(9, 12), rng.randint(0, 59)), tzinfo=VN_TZ
            )
            checked_by = meta["host_id"]
            settlement = settle_completed_booking(
                quote.room_revenue,
                quote.experience_revenue,
                quote.experience_margin,
                quote.voucher_discount,
            )
        elif status == "CANCELLED":
            if is_demo and demo_cancelled is not None:
                cancelled_at = demo_cancelled
            elif is_noshow:
                cancelled_at = get_noshow_threshold(check_in) + timedelta(
                    minutes=rng.randint(5, 45)
                )
            else:
                lo, hi = {"80": (74, 140), "50": (25, 70)}.get(cancel_tier, (2, 23))
                cancelled_at = get_checkin_deadline(check_in) - timedelta(hours=rng.randint(lo, hi))
                if cancelled_at <= created + timedelta(minutes=20):
                    cancelled_at = created + timedelta(minutes=30)
            settlement = settle_cancelled_booking(
                quote.room_revenue,
                quote.experience_revenue,
                quote.voucher_discount,
                cancel_at=cancelled_at,
                check_in=check_in,
                is_noshow=is_noshow,
            )
            refund_rate, refund_amount = settlement.refund_rate, settlement.refund_amount
        bid = len(T["bookings"]) + 1
        code = f"{'DEMO' if is_demo else 'AG26'}-{bid:05d}"
        add(
            "bookings",
            booking_code=code,
            user_id=user_id,
            homestay_id=meta["homestay_id"],
            room_id=r_id,
            voucher_id=vid,
            affiliate_id=affiliate_id,
            check_in=check_in,
            check_out=check_out,
            nights=quote.nights,
            guests=guests,
            created_at=created,
            room_revenue=quote.room_revenue,
            experience_revenue=quote.experience_revenue,
            voucher_discount=quote.voucher_discount,
            total_amount=quote.total_amount,
            status=status,
            hold_expires_at=hold_expires,
            checked_in_at=checked_in,
            checked_out_at=checked_out,
            checked_in_by=checked_by,
            cancelled_at=cancelled_at,
            refund_rate=refund_rate,
            refund_amount=refund_amount,
            is_demo=is_demo,
        )
        for n in quote.night_breakdown:
            add(
                "booking_nights",
                booking_id=bid,
                room_id=r_id,
                stay_date=n.stay_date,
                base_price=n.base_price,
                factor=n.factor,
                night_price=n.night_price,
            )
        for e in quote.experience_breakdown:
            add(
                "booking_experiences",
                booking_id=bid,
                experience_id=e.experience_id,
                quantity=e.quantity,
                unit_price=e.unit_price,
                subtotal=e.subtotal,
                margin_rate_snapshot=e.margin_rate_snapshot,
                platform_margin=e.platform_margin,
            )
        paid_at, to_email = (
            created + timedelta(minutes=rng.randint(2, 12)),
            users[user_id - 1]["email"],
        )

        def log_email(kind: str, sent_at: datetime) -> None:
            add(
                "email_logs",
                booking_id=bid,
                recipient_email=to_email,
                email_type=kind,
                status="SENT",
                sent_at=sent_at,
            )

        if status in ("CONFIRMED", "COMPLETED", "CANCELLED"):
            refunded = status == "CANCELLED" and refund_amount and refund_amount > 0
            add(
                "payments",
                booking_id=bid,
                tx_id=f"VQR{bid:07d}{rng.randint(100, 999)}",
                amount=quote.total_amount,
                payment_method="VIETQR_SANDBOX",
                status="REFUNDED" if refunded else "PAID",
                hmac_verified=True,
                webhook_timestamp=paid_at,
                paid_at=paid_at,
            )
            p_hash = hashlib.sha256(
                f"{code}|{user_id}|{r_id}|{check_in}|{quote.total_amount}".encode("utf-8")
            ).hexdigest()
            sig = hashlib.sha512(f"ANGIANGSTAY_RSA_SIM::{p_hash}".encode("utf-8")).hexdigest()
            add(
                "contracts",
                booking_id=bid,
                contract_code=f"HD-{code}",
                payload_hash=p_hash,
                digital_signature=f"SIG_V1_{sig[:88]}",
                qr_verify_token=f"QR_{code}_{p_hash[:16]}",
                signed_at=paid_at + timedelta(seconds=3),
            )
            log_email("E_CONTRACT", paid_at + timedelta(seconds=10))
            if status in ("COMPLETED", "CONFIRMED"):
                guide = max(
                    paid_at + timedelta(minutes=5),
                    get_checkin_deadline(check_in) - timedelta(hours=24),
                )
                if not is_demo or guide <= DEMO_NOW:
                    log_email("CHECKIN_GUIDE", guide)
                if (
                    not exp_items
                    and rng.random() < 0.50
                    and (not is_demo or paid_at + timedelta(hours=6) <= DEMO_NOW)
                ):
                    log_email("TOUR_UPSELL", paid_at + timedelta(hours=6))
        elif status == "EXPIRED" and rng.random() < 0.35:
            add(
                "payments",
                booking_id=bid,
                tx_id=f"VQR_FAIL_{bid:07d}",
                amount=quote.total_amount,
                payment_method="VIETQR_SANDBOX",
                status="FAILED",
                hmac_verified=False,
                webhook_timestamp=hold_expires,
                paid_at=None,
            )
        if settlement is not None:
            assert_escrow_balanced(settlement)
            released = (not is_demo and check_out <= date(2026, 6, 25)) or (
                is_demo and status == "COMPLETED" and bid % 2 == 0
            )
            base_ts = checked_out or cancelled_at
            rel_at = base_ts + timedelta(days=2) if released else None
            if is_demo and rel_at is not None and rel_at > DEMO_NOW:
                rel_at = min(DEMO_NOW - timedelta(hours=2), base_ts + timedelta(hours=6))
            add(
                "payouts",
                booking_id=bid,
                host_id=meta["host_id"],
                payout_type=settlement.payout_type,
                base_room_amount=settlement.base_room_amount,
                commission_rate=D("0.15"),
                platform_commission=settlement.platform_commission,
                host_amount=settlement.host_amount,
                status="PAID" if released else "PENDING",
                released_by=1 if released else None,
                released_at=rel_at,
            )
        if status == "COMPLETED":
            log_email("REVIEW_REQUEST", checked_out + timedelta(hours=3))
            if rng.random() < 0.62:
                old = rng.choices([5, 4, 3], weights=[0.64, 0.28, 0.08], k=1)[0]
                rng.randrange(
                    5 if old == 5 else (3 if old == 4 else 2)
                )  # giữ nhịp tiêu thụ rng chính
                rating = review_rng.choices(
                    [5, 4, 3, 2, 1], weights=[0.62, 0.26, 0.08, 0.03, 0.01], k=1
                )[0]
                rev_at = checked_out + timedelta(days=rng.randint(1, 5))
                if is_demo and rev_at > DEMO_NOW:
                    rev_at = min(DEMO_NOW - timedelta(hours=1), checked_out + timedelta(hours=12))
                add(
                    "reviews",
                    booking_id=bid,
                    user_id=user_id,
                    homestay_id=meta["homestay_id"],
                    rating=rating,
                    comment=pick_review_comment(review_rng, rating, meta["zone_code"]),
                    created_at=rev_at,
                )
        track_meta.append((bid, user_id, created, status, is_demo, affiliate_id))

    def random_stay() -> tuple[int, date, int]:
        r_id = rng.choice(all_room_ids)
        ci = rng.choices(
            all_days[:-2], weights=day_weights[room_meta[r_id]["zone_code"]][:-2], k=1
        )[0]
        return r_id, ci, max(1, min(rng.choice([1, 2, 2, 3]), (MAX_CHECKOUT - ci).days))

    for r_id, ci, nights in slots:
        register_booking(r_id, ci, nights, "COMPLETED")
    tiers = [("80", False)] * 100 + [("50", False)] * 88 + [("0", False)] * 37 + [("0", True)] * 25
    rng.shuffle(tiers)
    for tier, noshow in tiers:
        register_booking(*random_stay(), "CANCELLED", cancel_tier=tier, is_noshow=noshow)
    for _ in range(TARGET_EXPIRED):
        register_booking(*random_stay(), "EXPIRED")
    demo_occ: dict[int, set[date]] = {r: set() for r in room_meta}
    for i, (d_status, day, d_created, tier, noshow, d_cancelled) in enumerate(DEMO_PLAN):
        r_id, ci = all_room_ids[i % len(all_room_ids)], date(2026, 12, day)
        if d_status != "CANCELLED":
            while any(ci + timedelta(days=k) in demo_occ[r_id] for k in range(2)):
                ci += timedelta(days=1)
            demo_occ[r_id].update(ci + timedelta(days=k) for k in range(2))
        register_booking(
            r_id,
            ci,
            2,
            d_status,
            True,
            tier,
            noshow,
            DEMO_NOW - timedelta(minutes=d_created) if isinstance(d_created, int) else d_created,
            d_cancelled,
        )

    for hs in cat["homestays"]:
        rs = [r["rating"] for r in T["reviews"] if r["homestay_id"] == hs["id"]]
        if rs:
            hs["avg_rating"], hs["review_count"] = (
                (D(sum(rs)) / D(len(rs))).quantize(D("0.01")),
                len(rs),
            )
    for r_id in all_room_ids:
        free = [d for d in all_days if d not in occupied[r_id]]
        for ld in rng.sample(free, k=min(1 if r_id % 3 else 2, len(free))):
            add(
                "room_locks",
                room_id=r_id,
                locked_by=room_meta[r_id]["host_id"],
                lock_date=ld,
                reason=rng.choice(LOCK_REASONS),
            )

    sessions = 0

    def funnel_session(
        max_step: int,
        end: datetime,
        uid: int | None,
        bid: int | None,
        aff_id: int | None,
        demo: bool,
    ) -> None:
        nonlocal sessions
        sessions += 1
        sid = f"SES_{'DEMO' if demo else '2026'}_{sessions:06d}"
        utm_src, utm_camp = (
            aff_utm[aff_id] if aff_id is not None else weighted_choice(rng, UTM_CHOICES)[:2]
        )
        device = weighted_choice(rng, DEVICE_CHOICES)[0]
        offsets = [0]
        for _ in range(max_step):
            offsets.append(offsets[-1] + rng.randint(45, 360))
        start = end - timedelta(seconds=offsets[-1])
        for step in range(max_step + 1):
            add(
                "tracking_events",
                session_id=sid,
                user_id=uid,
                booking_id=bid,
                event_name=FUNNEL_STEPS[step],
                utm_source=utm_src,
                utm_campaign=utm_camp,
                device_type=device,
                event_time=start + timedelta(seconds=offsets[step]),
                is_demo=demo,
            )

    confirmed = expired = 0
    for bid, uid, created, status, demo, aff_id in track_meta:
        step = (
            (4 if status != "PENDING_HOLD" else 3)
            if demo
            else (4 if status in ("COMPLETED", "CANCELLED") else 3 if status == "EXPIRED" else -1)
        )
        if step < 0:
            continue
        confirmed += not demo and step == 4
        expired += not demo and step == 3
        funnel_session(step, created, uid, bid, aff_id, demo)
    assert confirmed == TARGET_COMPLETED + TARGET_CANCELLED
    global_weights = [seasonal_weight(d, "CHAU_DOC") for d in all_days]
    for stop, count in (
        (3, 2700 - confirmed - expired),
        (2, 1500),
        (1, 7800),
        (0, TARGET_SESSIONS - 12000),
    ):
        for _ in range(count):
            day = rng.choices(all_days, weights=global_weights, k=1)[0]
            end = datetime.combine(
                day, time(rng.randint(6, 23), rng.randint(0, 59), rng.randint(0, 59)), tzinfo=VN_TZ
            )
            funnel_session(
                stop,
                end,
                rng.choice(customer_ids) if (stop >= 2 and rng.random() < 0.45) else None,
                None,
                None,
                False,
            )
    for ev_type, count, resource, detail in SECURITY_PLAN:
        for _ in range(count):
            day = rng.choices(all_days, weights=global_weights, k=1)[0]
            ts = datetime.combine(
                day, time(rng.randint(0, 23), rng.randint(0, 59), rng.randint(0, 59)), tzinfo=VN_TZ
            )
            uid = rng.choice(customer_ids) if ev_type != "WEBHOOK_SIGNATURE_ERROR" else None
            ip = f"{rng.choice(['113.161', '14.169', '171.244', '42.118', '27.72'])}.{rng.randint(1, 254)}.{rng.randint(1, 254)}"
            add(
                "security_logs",
                event_type=ev_type,
                user_id=uid,
                role_snapshot="CUSTOMER" if uid else "ANONYMOUS",
                ip_address=ip,
                target_resource=resource,
                detail=detail,
                created_at=ts,
            )
    assert len(T["security_logs"]) == TARGET_SECURITY_LOGS

    first_seen: dict[int, datetime] = {}
    for rows_list, tk in (
        (T["bookings"], "created_at"),
        (T["tracking_events"], "event_time"),
        (T["security_logs"], "created_at"),
    ):
        for r in rows_list:
            if r["user_id"] is not None and (
                r["user_id"] not in first_seen or r[tk] < first_seen[r["user_id"]]
            ):
                first_seen[r["user_id"]] = r[tk]
    for u in users:
        if u["id"] in first_seen and u["created_at"] >= first_seen[u["id"]]:
            u["created_at"] = first_seen[u["id"]] - timedelta(
                days=review_rng.randint(1, 7), hours=review_rng.randint(1, 12)
            )

    tables = {
        "users": users,
        **{
            k: cat[k]
            for k in (
                "zones",
                "attractions",
                "homestays",
                "room_types",
                "rooms",
                "pricing_rules",
                "experiences",
                "affiliates",
                "blog_posts",
                "blog_post_homestays",
            )
        },
        "vouchers": list(vouchers.values()),
        **T,
    }
    bi = [b for b in T["bookings"] if not b["is_demo"]]
    nights_done = sum(b["nights"] for b in bi if b["status"] == "COMPLETED")
    summary = {
        "table_counts": {k: len(v) for k, v in tables.items()},
        "bookings_bi_by_status": dict(Counter(b["status"] for b in bi)),
        "bookings_demo": len(T["bookings"]) - len(bi),
        "occupancy_rate_pct": round(nights_done * 100 / (len(cat["rooms"]) * len(all_days)), 2),
        "voucher_used_counts": {v["code"]: v["used_count"] for v in vouchers.values()},
        "tracking_events_bi": sum(1 for e in T["tracking_events"] if not e["is_demo"]),
        "security_logs_by_type": dict(Counter(s["event_type"] for s in T["security_logs"])),
    }
    return {"seed": seed, "tables": tables, "summary": summary}


def export_to_sql(
    dataset: dict[str, Any], sql_path: Path, batch: int = 500, media: bool = True
) -> None:
    """Ghi file SQL PostgreSQL idempotent (TRUNCATE ... RESTART IDENTITY CASCADE). media=False bỏ 4 cột V5 của homestays."""
    sql_path.parent.mkdir(parents=True, exist_ok=True)
    with sql_path.open("w", encoding="utf-8", newline="\n") as fp:
        fp.write(
            f"-- AnGiangStay seed (23 bảng) — deterministic seed={dataset.get('seed', RANDOM_SEED)}\nBEGIN;\nSET TIME ZONE 'Asia/Ho_Chi_Minh';\n"
        )
        fp.write(f"TRUNCATE TABLE {', '.join(INSERT_ORDER)} RESTART IDENTITY CASCADE;\n\n")
        for table in INSERT_ORDER:
            table_rows = dataset["tables"][table]
            cols = [
                c for c in table_rows[0] if media or table != "homestays" or c not in MEDIA_COLS
            ]
            fp.write(f"-- {table} ({len(table_rows)} rows)\n")
            for i in range(0, len(table_rows), batch):
                values = ",\n".join(
                    "  (" + ", ".join(sql_val(r[c]) for c in cols) + ")"
                    for r in table_rows[i : i + batch]
                )
                fp.write(f"INSERT INTO {table} ({', '.join(cols)}) VALUES\n{values};\n")
            if "id" in cols:
                fp.write(
                    f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), COALESCE((SELECT MAX(id) FROM {table}), 1), TRUE);\n"
                )
            fp.write("\n")
        fp.write("COMMIT;\n")


def load_sql(sql_path: Path, container: str, yes_wipe: bool = False) -> None:
    """Nạp SQL vào Postgres container; từ chối chạy ở profile prod hoặc khi thiếu --yes-wipe."""
    if "prod" in [p.strip() for p in os.getenv("SPRING_PROFILES_ACTIVE", "").lower().split(",")]:
        raise RuntimeError(
            "Từ chối --load-db khi SPRING_PROFILES_ACTIVE chứa 'prod' (seed sẽ TRUNCATE toàn bộ bảng)."
        )
    if not yes_wipe:
        raise RuntimeError(
            "Thao tác --load-db sẽ TRUNCATE toàn bộ 23 bảng; truyền thêm --yes-wipe để xác nhận."
        )
    user, db = os.getenv("DB_USERNAME", "angiangstay"), os.getenv("DB_NAME", "angiangstay")
    with sql_path.open("rb") as fp:
        res = subprocess.run(
            [
                "docker",
                "exec",
                "-i",
                container,
                "psql",
                "-v",
                "ON_ERROR_STOP=1",
                "-U",
                user,
                "-d",
                db,
            ],
            stdin=fp,
            capture_output=True,
        )
    if res.returncode != 0:
        raise RuntimeError(
            f"Không thể nạp SQL qua container '{container}':\n{res.stderr.decode('utf-8', errors='replace')}"
        )
    print(f"[OK] Đã nạp {sql_path} vào container '{container}' (db={db}).")


def main() -> None:
    ap = argparse.ArgumentParser(description="Sinh dữ liệu 23 bảng cho AnGiangStay")
    ap.add_argument("--output-dir", type=Path, default=HERE / "output")
    ap.add_argument("--seed", type=int, default=RANDOM_SEED)
    ap.add_argument(
        "--load-db",
        action="store_true",
        help="Nạp file SQL vào Postgres Docker container (yêu cầu --yes-wipe)",
    )
    ap.add_argument(
        "--yes-wipe",
        action="store_true",
        help="Xác nhận TRUNCATE & nạp lại dữ liệu khi dùng --load-db",
    )
    ap.add_argument("--container", default="angiangstay-postgres")
    ap.add_argument(
        "--no-media",
        action="store_true",
        help="Bỏ 4 cột V5 của homestays (DB chưa chạy migration V5)",
    )
    args = ap.parse_args()
    dataset = generate_all_data(args.seed)
    sql_path = args.output_dir / "seed_data.sql"
    export_to_sql(dataset, sql_path, media=not args.no_media)
    (args.output_dir / "seed_summary.json").write_text(
        json.dumps(dataset["summary"], ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(
        f"[OK] {sql_path} ({sql_path.stat().st_size / 1048576:.2f} MB)\n{json.dumps(dataset['summary'], ensure_ascii=False, indent=2)}"
    )
    if args.load_db:
        load_sql(sql_path, args.container, yes_wipe=args.yes_wipe)


if __name__ == "__main__":
    main()
