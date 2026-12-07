"""Unit test tự động cho bộ luật nghiệp vụ & máy tính tài chính AnGiangStay.

Chạy toàn bộ 17 tình huống vàng từ golden_test_cases.json cộng thêm các kiểm thử biên
về validation đầu vào tài chính, tách hoàn tiền phòng/tour, No-show, vòng đời Voucher
và kiểm định đẳng thức assert_escrow_balanced.

Cách chạy:
    python -m unittest discover -s data-seed -p "test_*.py" -v
"""

from __future__ import annotations

import json
import sys
import unittest
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

CURRENT_DIR = Path(__file__).resolve().parent
if str(CURRENT_DIR) not in sys.path:
    sys.path.insert(0, str(CURRENT_DIR))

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

GOLDEN_FILE = CURRENT_DIR / "golden_test_cases.json"


def _parse_voucher(raw: dict | None) -> Voucher | None:
    if raw is None:
        return None
    return Voucher(
        code=raw["code"],
        discount_type=raw["discount_type"],
        discount_value=Decimal(str(raw["discount_value"])),
        min_order=Decimal(str(raw["min_order"])),
        usage_limit=int(raw["usage_limit"]),
        used_count=int(raw["used_count"]),
        valid_from=datetime.fromisoformat(raw["valid_from"]),
        valid_to=datetime.fromisoformat(raw["valid_to"]),
    )


def _parse_experiences(raw_list: list[dict]) -> list[ExperienceItem]:
    return [
        ExperienceItem(
            experience_id=int(item["experience_id"]),
            quantity=int(item["quantity"]),
            unit_price=Decimal(str(item["unit_price"])),
            margin_rate=Decimal(str(item["margin_rate"])),
        )
        for item in raw_list
    ]


class TestGoldenBusinessRules(unittest.TestCase):
    """Kiểm thử khớp 100% từng đồng với golden_test_cases.json."""

    @classmethod
    def setUpClass(cls) -> None:
        with GOLDEN_FILE.open("r", encoding="utf-8") as fp:
            cls.data = json.load(fp)

    def test_all_booking_golden_cases(self) -> None:
        cases = self.data["booking_cases"]
        self.assertGreaterEqual(len(cases), 15, "Phải có ít nhất 15 tình huống vàng")

        for case in cases:
            with self.subTest(case_id=case["id"]):
                inp = case["input"]
                voucher = _parse_voucher(inp["voucher"])
                experiences = _parse_experiences(inp["experiences"])
                check_in = date.fromisoformat(inp["check_in"])
                check_out = date.fromisoformat(inp["check_out"])
                now = datetime.fromisoformat(inp["now"])
                outcome = inp["outcome"]

                if outcome == "ERROR":
                    with self.assertRaises(VoucherValidationError) as ctx:
                        calculate_booking_quote(
                            base_price=inp["base_price"],
                            zone_code=inp["zone_code"],
                            check_in=check_in,
                            check_out=check_out,
                            experiences=experiences,
                            voucher=voucher,
                            now=now,
                        )
                    self.assertEqual(ctx.exception.error_code, case["expected_error"])
                    continue

                quote = calculate_booking_quote(
                    base_price=inp["base_price"],
                    zone_code=inp["zone_code"],
                    check_in=check_in,
                    check_out=check_out,
                    experiences=experiences,
                    voucher=voucher,
                    now=now,
                )

                exp = case["expected"]
                self.assertEqual(quote.nights, exp["nights"])
                self.assertEqual(
                    [f"{n.factor:.2f}" for n in quote.night_breakdown],
                    exp["night_factors"],
                )
                self.assertEqual(
                    [int(n.night_price) for n in quote.night_breakdown],
                    exp["night_prices"],
                )
                self.assertEqual(int(quote.room_revenue), exp["room_revenue"])
                self.assertEqual(int(quote.experience_revenue), exp["experience_revenue"])
                self.assertEqual(int(quote.voucher_discount), exp["voucher_discount"])
                self.assertEqual(int(quote.total_amount), exp["total_amount"])

                if outcome == "COMPLETED":
                    settlement = settle_completed_booking(
                        room_revenue=quote.room_revenue,
                        experience_revenue=quote.experience_revenue,
                        experience_margin=quote.experience_margin,
                        voucher_discount=quote.voucher_discount,
                    )
                elif outcome == "CANCELLED":
                    cancel_at = datetime.fromisoformat(inp["cancel_at"])
                    exp_refund_rate = inp.get(
                        "experience_refund_rate", DEFAULT_CANCELLED_EXPERIENCE_REFUND_RATE
                    )
                    exp_margin_rate = inp.get(
                        "experience_margin_rate", DEFAULT_EXPERIENCE_MARGIN_RATE
                    )
                    settlement = settle_cancelled_booking(
                        room_revenue=quote.room_revenue,
                        experience_revenue=quote.experience_revenue,
                        voucher_discount=quote.voucher_discount,
                        cancel_at=cancel_at,
                        check_in=check_in,
                        experience_refund_rate=exp_refund_rate,
                        experience_margin_rate=exp_margin_rate,
                    )
                elif outcome == "NOSHOW":
                    settlement = settle_cancelled_booking(
                        room_revenue=quote.room_revenue,
                        experience_revenue=quote.experience_revenue,
                        voucher_discount=quote.voucher_discount,
                        is_noshow=True,
                    )
                else:
                    self.fail(f"Outcome không hợp lệ: {outcome}")

                assert_escrow_balanced(settlement)

                self.assertEqual(settlement.payout_type, exp["payout_type"])
                self.assertEqual(f"{settlement.refund_rate:.2f}", exp["refund_rate"])
                self.assertEqual(
                    f"{settlement.experience_refund_rate:.2f}",
                    exp["experience_refund_rate"],
                )
                self.assertEqual(int(settlement.room_refund_amount), exp["room_refund_amount"])
                self.assertEqual(
                    int(settlement.experience_refund_amount),
                    exp["experience_refund_amount"],
                )
                self.assertEqual(int(settlement.refund_amount), exp["refund_amount"])
                self.assertEqual(int(settlement.base_room_amount), exp["base_room_amount"])
                self.assertEqual(
                    int(settlement.experience_retained_amount),
                    exp["experience_retained_amount"],
                )
                self.assertEqual(int(settlement.host_amount), exp["host_amount"])
                self.assertEqual(int(settlement.platform_commission), exp["platform_commission"])
                self.assertEqual(int(settlement.experience_margin), exp["experience_margin"])
                self.assertEqual(int(settlement.partner_cost), exp["partner_cost"])
                self.assertEqual(int(settlement.platform_net_revenue), exp["platform_net_revenue"])

    def test_noshow_boundary_cases(self) -> None:
        for case in self.data["noshow_boundary_cases"]:
            with self.subTest(case_id=case["id"]):
                checked_in_at = (
                    datetime.fromisoformat(case["checked_in_at"])
                    if case["checked_in_at"] is not None
                    else None
                )
                allowed = can_mark_noshow(
                    booking_status=case["booking_status"],
                    checked_in_at=checked_in_at,
                    check_in=date.fromisoformat(case["check_in"]),
                    now=datetime.fromisoformat(case["now"]),
                )
                self.assertEqual(allowed, case["expected_allowed"])

    def test_voucher_lifecycle_cases(self) -> None:
        for case in self.data["voucher_lifecycle_cases"]:
            with self.subTest(case_id=case["id"]):
                actual = next_voucher_used_count(
                    case["current_used_count"],
                    case["transition"],
                )
                self.assertEqual(actual, case["expected_used_count"])

    def test_voucher_expired_and_usage_exceeded_errors(self) -> None:
        expired_voucher = Voucher(
            code="EXPIRED01",
            discount_type="FIXED",
            discount_value=Decimal("50000"),
            min_order=Decimal("0"),
            usage_limit=10,
            used_count=2,
            valid_from=datetime(2026, 1, 1, 0, 0, tzinfo=VN_TZ),
            valid_to=datetime(2026, 2, 1, 23, 59, tzinfo=VN_TZ),
        )
        with self.assertRaises(VoucherValidationError) as ctx:
            calculate_booking_quote(
                base_price=500000,
                zone_code="CHAU_DOC",
                check_in=date(2026, 3, 10),
                check_out=date(2026, 3, 11),
                voucher=expired_voucher,
                now=datetime(2026, 3, 1, 10, 0, tzinfo=VN_TZ),
            )
        self.assertEqual(ctx.exception.error_code, "VOUCHER_EXPIRED")

        exhausted_voucher = Voucher(
            code="FULL10",
            discount_type="PERCENT",
            discount_value=Decimal("10"),
            min_order=Decimal("0"),
            usage_limit=10,
            used_count=10,
            valid_from=datetime(2026, 1, 1, 0, 0, tzinfo=VN_TZ),
            valid_to=datetime(2026, 6, 30, 23, 59, tzinfo=VN_TZ),
        )
        with self.assertRaises(VoucherValidationError) as ctx2:
            calculate_booking_quote(
                base_price=500000,
                zone_code="CHAU_DOC",
                check_in=date(2026, 3, 10),
                check_out=date(2026, 3, 11),
                voucher=exhausted_voucher,
                now=datetime(2026, 3, 1, 10, 0, tzinfo=VN_TZ),
            )
        self.assertEqual(ctx2.exception.error_code, "VOUCHER_USAGE_EXCEEDED")

    def test_financial_input_validations(self) -> None:
        """Hạng mục 2 (P0): Chặn toàn bộ dữ liệu tài chính sai trước khi đối soát."""
        # refund_rate > 1 hoặc < 0
        with self.assertRaises(ValueError):
            settle_cancelled_booking(room_revenue=1000000, refund_rate="1.50")
        with self.assertRaises(ValueError):
            settle_cancelled_booking(room_revenue=1000000, refund_rate="-0.10")

        # experience_refund_rate ngoài [0, 1]
        with self.assertRaises(ValueError):
            settle_cancelled_booking(
                room_revenue=1000000,
                experience_revenue=300000,
                refund_rate="0.50",
                experience_refund_rate="1.20",
            )
        with self.assertRaises(ValueError):
            settle_cancelled_booking(
                room_revenue=1000000,
                experience_revenue=300000,
                refund_rate="0.50",
                experience_refund_rate="-0.05",
            )

        # Doanh thu / voucher âm
        with self.assertRaises(ValueError):
            settle_completed_booking(room_revenue=-100000)
        with self.assertRaises(ValueError):
            settle_completed_booking(room_revenue=1000000, experience_revenue=-50000)
        with self.assertRaises(ValueError):
            settle_completed_booking(room_revenue=1000000, voucher_discount=-1000)

        # Voucher vượt trần 15% tiền phòng
        with self.assertRaises(ValueError):
            settle_completed_booking(room_revenue=1000000, voucher_discount=150001)
        with self.assertRaises(ValueError):
            settle_cancelled_booking(
                room_revenue=1000000,
                voucher_discount=200000,
                refund_rate="0.50",
            )

        # experience_margin > experience_revenue hoặc âm
        with self.assertRaises(ValueError):
            settle_completed_booking(
                room_revenue=1000000,
                experience_revenue=200000,
                experience_margin=250000,
            )
        with self.assertRaises(ValueError):
            settle_completed_booking(
                room_revenue=1000000,
                experience_revenue=200000,
                experience_margin=-1,
            )

    def test_assert_escrow_balanced_catches_drift(self) -> None:
        broken = EscrowSettlement(
            status="COMPLETED",
            payout_type="COMPLETED_STAY",
            room_revenue=Decimal("1000000"),
            experience_revenue=Decimal("0"),
            voucher_discount=Decimal("0"),
            total_amount=Decimal("1000000"),
            refund_rate=Decimal("0.00"),
            experience_refund_rate=Decimal("0.00"),
            room_refund_amount=Decimal("0"),
            experience_refund_amount=Decimal("0"),
            refund_amount=Decimal("0"),
            base_room_amount=Decimal("1000000"),
            experience_retained_amount=Decimal("0"),
            host_amount=Decimal("850000"),
            platform_commission=Decimal("150001"),  # cố tình lệch +1đ
            experience_margin=Decimal("0"),
            partner_cost=Decimal("0"),
            platform_net_revenue=Decimal("150001"),
        )
        with self.assertRaises(AssertionError):
            assert_escrow_balanced(broken)

    def test_exhaustive_odd_vnd_rounding_sweep(self) -> None:
        """Quét 100 giá trị lẻ liên tiếp (phòng + trải nghiệm) đảm bảo lệch luôn = 0đ."""
        for price in range(100001, 100101):
            exp_rev = price + 333
            exp_margin = exp_rev - int(round_vnd(Decimal(exp_rev) * Decimal("0.80")))
            s_comp = settle_completed_booking(
                room_revenue=price,
                experience_revenue=exp_rev,
                experience_margin=exp_margin,
            )
            assert_escrow_balanced(s_comp)
            for r_rate in ("0.80", "0.50", "0.00"):
                for e_rate in ("1.00", "0.50", "0.00"):
                    s_canc = settle_cancelled_booking(
                        room_revenue=price,
                        experience_revenue=exp_rev,
                        refund_rate=r_rate,
                        experience_refund_rate=e_rate,
                    )
                    assert_escrow_balanced(s_canc)


if __name__ == "__main__":
    unittest.main(verbosity=2)
