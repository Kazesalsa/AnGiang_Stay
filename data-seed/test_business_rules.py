"""Unit test bộ luật nghiệp vụ & dữ liệu seed AnGiangStay (golden_test_cases.json + kiểm tra seed không cần DB).

python3 -m unittest discover -s data-seed -p "test_*.py" -v
"""

from __future__ import annotations

import json
import os
import sys
import tempfile
import unittest
from collections import Counter
from datetime import date, datetime
from decimal import Decimal as D
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import seed_data as sd  # noqa: E402
from business_rules import (  # noqa: E402
    DEFAULT_CANCELLED_EXPERIENCE_REFUND_RATE,
    DEFAULT_EXPERIENCE_MARGIN_RATE,
    EscrowSettlement,
    ExperienceItem,
    VN_TZ,
    Voucher,
    VoucherValidationError,
    assert_escrow_balanced,
    calculate_booking_quote,
    can_mark_noshow,
    next_voucher_used_count,
    round_vnd,
    settle_cancelled_booking,
    settle_completed_booking,
)


def make_voucher(raw: dict | None) -> Voucher | None:
    if raw is None:
        return None
    return Voucher(
        **{
            **raw,
            "discount_value": D(str(raw["discount_value"])),
            "min_order": D(str(raw["min_order"])),
            "valid_from": datetime.fromisoformat(raw["valid_from"]),
            "valid_to": datetime.fromisoformat(raw["valid_to"]),
        }
    )


class TestGoldenBusinessRules(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.data = json.loads((HERE / "golden_test_cases.json").read_text(encoding="utf-8"))

    def test_all_booking_golden_cases(self) -> None:
        cases = self.data["booking_cases"]
        self.assertGreaterEqual(len(cases), 15)
        for case in cases:
            with self.subTest(case_id=case["id"]):
                inp, outcome = case["input"], case["input"]["outcome"]
                check_in = date.fromisoformat(inp["check_in"])
                args = dict(
                    base_price=inp["base_price"],
                    zone_code=inp["zone_code"],
                    check_in=check_in,
                    check_out=date.fromisoformat(inp["check_out"]),
                    voucher=make_voucher(inp["voucher"]),
                    experiences=[
                        ExperienceItem(
                            int(e["experience_id"]),
                            int(e["quantity"]),
                            D(str(e["unit_price"])),
                            D(str(e["margin_rate"])),
                        )
                        for e in inp["experiences"]
                    ],
                    now=datetime.fromisoformat(inp["now"]),
                )
                if outcome == "ERROR":
                    with self.assertRaises(VoucherValidationError) as ctx:
                        calculate_booking_quote(**args)
                    self.assertEqual(ctx.exception.error_code, case["expected_error"])
                    continue
                quote, exp = calculate_booking_quote(**args), case["expected"]
                money = (quote.room_revenue, quote.experience_revenue, quote.voucher_discount)
                if outcome == "COMPLETED":
                    s = settle_completed_booking(
                        money[0], money[1], quote.experience_margin, money[2]
                    )
                elif outcome == "CANCELLED":
                    s = settle_cancelled_booking(
                        *money,
                        cancel_at=datetime.fromisoformat(inp["cancel_at"]),
                        check_in=check_in,
                        experience_refund_rate=inp.get(
                            "experience_refund_rate", DEFAULT_CANCELLED_EXPERIENCE_REFUND_RATE
                        ),
                        experience_margin_rate=inp.get(
                            "experience_margin_rate", DEFAULT_EXPERIENCE_MARGIN_RATE
                        ),
                    )
                elif outcome == "NOSHOW":
                    s = settle_cancelled_booking(*money, is_noshow=True)
                else:
                    self.fail(f"Outcome không hợp lệ: {outcome}")
                assert_escrow_balanced(s)
                actual = {
                    "night_factors": [f"{n.factor:.2f}" for n in quote.night_breakdown],
                    "night_prices": [int(n.night_price) for n in quote.night_breakdown],
                    "payout_type": s.payout_type,
                    **{
                        k: getattr(quote, k)
                        for k in (
                            "nights",
                            "room_revenue",
                            "experience_revenue",
                            "voucher_discount",
                            "total_amount",
                        )
                    },
                    **{k: getattr(s, k) for k in exp if hasattr(s, k)},
                }
                for key, want in exp.items():
                    got = actual[key]
                    self.assertEqual(
                        f"{got:.2f}"
                        if key.endswith("_rate")
                        else got
                        if isinstance(got, (list, str))
                        else int(got),
                        want,
                        key,
                    )

    def test_noshow_and_voucher_lifecycle(self) -> None:
        for c in self.data["noshow_boundary_cases"]:
            with self.subTest(case_id=c["id"]):
                ci_at = (
                    datetime.fromisoformat(c["checked_in_at"])
                    if c["checked_in_at"] is not None
                    else None
                )
                self.assertEqual(
                    can_mark_noshow(
                        c["booking_status"],
                        ci_at,
                        date.fromisoformat(c["check_in"]),
                        datetime.fromisoformat(c["now"]),
                    ),
                    c["expected_allowed"],
                )
        for c in self.data["voucher_lifecycle_cases"]:
            with self.subTest(case_id=c["id"]):
                self.assertEqual(
                    next_voucher_used_count(c["current_used_count"], c["transition"]),
                    c["expected_used_count"],
                )

    def test_voucher_errors_and_financial_validations(self) -> None:
        for dtype, val, used, vto, code in (
            ("FIXED", "50000", 2, datetime(2026, 2, 1, 23, 59, tzinfo=VN_TZ), "VOUCHER_EXPIRED"),
            (
                "PERCENT",
                "10",
                10,
                datetime(2026, 6, 30, 23, 59, tzinfo=VN_TZ),
                "VOUCHER_USAGE_EXCEEDED",
            ),
        ):
            v = Voucher("V", dtype, D(val), D(0), 10, used, datetime(2026, 1, 1, tzinfo=VN_TZ), vto)
            with self.assertRaises(VoucherValidationError) as ctx:
                calculate_booking_quote(
                    500000,
                    "CHAU_DOC",
                    date(2026, 3, 10),
                    date(2026, 3, 11),
                    voucher=v,
                    now=datetime(2026, 3, 1, 10, tzinfo=VN_TZ),
                )
            self.assertEqual(ctx.exception.error_code, code)
        bad = (
            (settle_cancelled_booking, (1000000,), {"refund_rate": "1.50"}),
            (settle_cancelled_booking, (1000000,), {"refund_rate": "-0.10"}),
            (
                settle_cancelled_booking,
                (1000000, 300000),
                {"refund_rate": "0.50", "experience_refund_rate": "1.20"},
            ),
            (
                settle_cancelled_booking,
                (1000000, 300000),
                {"refund_rate": "0.50", "experience_refund_rate": "-0.05"},
            ),
            (settle_completed_booking, (-100000,), {}),
            (settle_completed_booking, (1000000, -50000), {}),
            (settle_completed_booking, (1000000,), {"voucher_discount": -1000}),
            (settle_completed_booking, (1000000,), {"voucher_discount": 150001}),
            (
                settle_cancelled_booking,
                (1000000,),
                {"voucher_discount": 200000, "refund_rate": "0.50"},
            ),
            (settle_completed_booking, (1000000, 200000, 250000), {}),
            (settle_completed_booking, (1000000, 200000, -1), {}),
        )
        for i, (fn, a, kw) in enumerate(bad):
            with self.subTest(i=i), self.assertRaises(ValueError):
                fn(*a, **kw)

    def test_escrow_drift_and_odd_vnd_sweep(self) -> None:
        z = D(0)
        with self.assertRaises(AssertionError):
            assert_escrow_balanced(
                EscrowSettlement(
                    "COMPLETED",
                    "COMPLETED_STAY",
                    D(1000000),
                    z,
                    z,
                    D(1000000),
                    D("0.00"),
                    D("0.00"),
                    z,
                    z,
                    z,
                    D(1000000),
                    z,
                    D(850000),
                    D(150001),
                    z,
                    z,
                    D(150001),
                )
            )
        for price in range(100001, 100101):
            exp = price + 333
            assert_escrow_balanced(
                settle_completed_booking(price, exp, exp - int(round_vnd(D(exp) * D("0.80"))))
            )
            for r_rate in ("0.80", "0.50", "0.00"):
                for e_rate in ("1.00", "0.50", "0.00"):
                    assert_escrow_balanced(
                        settle_cancelled_booking(
                            price, exp, refund_rate=r_rate, experience_refund_rate=e_rate
                        )
                    )


class TestSeedData(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.data = sd.generate_all_data()
        cls.t = cls.data["tables"]

    def test_unique_valid_phones_and_homestay_media(self) -> None:
        phones = [u["phone"] for u in self.t["users"]]
        self.assertEqual((len(phones), len(set(phones))), (160, 160))
        self.assertEqual([p for p in phones if not sd.PHONE_RE.match(p)], [])
        self.assertEqual(len(self.t["homestays"]), 15)
        for h in self.t["homestays"]:
            gallery = json.loads(h["gallery_urls"])
            self.assertTrue(
                h["address"] and h["description"] and h["thumbnail_url"].startswith("/images/"),
                h["slug"],
            )
            self.assertEqual((len(gallery), gallery[0]), (5, h["thumbnail_url"]), h["slug"])

    def test_bookings_overlap_escrow_determinism_and_export_guards(self) -> None:
        bookings = self.t["bookings"]
        self.assertEqual(
            Counter("DEMO" if b["is_demo"] else b["status"] for b in bookings),
            Counter({"COMPLETED": 1850, "CANCELLED": 250, "EXPIRED": 120, "DEMO": 20}),
        )
        nights = Counter(
            (b["room_id"], b["check_in"].toordinal() + k)
            for b in bookings
            if b["status"] in ("PENDING_HOLD", "CONFIRMED", "COMPLETED")
            for k in range(b["nights"])
        )
        self.assertEqual(max(nights.values()), 1)
        self.assertTrue(
            all(
                p["host_amount"] + p["platform_commission"] == p["base_room_amount"]
                for p in self.t["payouts"]
            )
        )
        self.assertNotIn("demo_password_plain", self.data["summary"])
        again = sd.generate_all_data()["tables"]
        self.assertTrue(
            all(self.t[n] == again[n] for n in ("users", "bookings", "reviews", "tracking_events"))
        )
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "seed.sql"
            sd.export_to_sql(self.data, p, media=False)
            sql = p.read_text(encoding="utf-8")
            self.assertNotIn("thumbnail_url", sql)
            self.assertNotIn("AnGiang@2026", sql)
            with self.assertRaises(RuntimeError):
                sd.load_sql(p, "angiangstay-postgres", yes_wipe=False)
            old_prof = os.environ.get("SPRING_PROFILES_ACTIVE")
            try:
                os.environ["SPRING_PROFILES_ACTIVE"] = "prod"
                with self.assertRaises(RuntimeError):
                    sd.load_sql(p, "angiangstay-postgres", yes_wipe=True)
            finally:
                os.environ.pop(
                    "SPRING_PROFILES_ACTIVE", None
                ) if old_prof is None else os.environ.__setitem__(
                    "SPRING_PROFILES_ACTIVE", old_prof
                )


if __name__ == "__main__":
    unittest.main(verbosity=2)
