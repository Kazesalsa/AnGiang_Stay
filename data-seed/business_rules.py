"""Bộ luật nghiệp vụ & máy tính tài chính AnGiangStay (nguồn chuẩn cho Backend Java và data-seed).

1. Giá động từng đêm: lấy MAX hệ số (cuối tuần 1.20, lễ/Tết/Vía Bà...), không nhân chồng.
2. Voucher: trần <= 15% tiền phòng (FIXED vượt trần => lỗi, PERCENT tự chặn trần); CANCELLED giữ lượt, EXPIRED nhả lượt.
3. Mốc giờ UTC+7: hoàn phòng tính từ 14:00 check_in (>=72h 80%, 24-72h 50%, <24h 0%); No-show từ 22:00.
4. Escrow: phòng chia Host 85% / Sàn 15% (HALF_UP, ±1đ về Sàn); trải nghiệm chia Đối tác / Sàn; lệch luôn = 0 VNĐ.
"""

from __future__ import annotations

from collections import namedtuple
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Iterable, Optional, Sequence

VN_TZ = timezone(timedelta(hours=7), name="Asia/Ho_Chi_Minh")
DEFAULT_CHECKIN_HOUR, NOSHOW_HOUR = 14, 22
HOST_COMMISSION_RATE = Decimal("0.85")  # Sàn giữ 15%
DEFAULT_EXPERIENCE_MARGIN_RATE, DEFAULT_CANCELLED_EXPERIENCE_REFUND_RATE = (
    Decimal("0.20"),
    Decimal("1.00"),
)
VALID_ZONES = ("CHAU_DOC", "TINH_BIEN", "TRI_TON", "LONG_XUYEN")
WEEKEND_WEEKDAYS, WEEKEND_MULTIPLIER, WEEKDAY_MULTIPLIER = (
    (4, 5),
    Decimal("1.20"),
    Decimal("1.00"),
)  # Thứ 6, Thứ 7
ZERO, ONE, CENT = Decimal("0"), Decimal("1"), Decimal("0.01")

PricingRule = namedtuple(
    "PricingRule", "rule_name zone_code priority start_date end_date multiplier"
)
NightQuote = namedtuple("NightQuote", "stay_date base_price factor night_price applied_rule")
ExperienceItem = namedtuple(
    "ExperienceItem",
    "experience_id quantity unit_price margin_rate",
    defaults=(DEFAULT_EXPERIENCE_MARGIN_RATE,),
)
ExperienceQuote = namedtuple(
    "ExperienceQuote",
    "experience_id quantity unit_price subtotal margin_rate_snapshot platform_margin partner_cost",
)
Voucher = namedtuple(
    "Voucher",
    "code discount_type discount_value min_order usage_limit used_count valid_from valid_to",
)
BookingQuote = namedtuple(
    "BookingQuote",
    "nights night_breakdown experience_breakdown room_revenue experience_revenue "
    "experience_margin partner_cost_if_completed voucher_discount total_amount",
)
EscrowSettlement = namedtuple(
    "EscrowSettlement",
    "status payout_type room_revenue experience_revenue voucher_discount total_amount "
    "refund_rate experience_refund_rate room_refund_amount experience_refund_amount refund_amount "
    "base_room_amount experience_retained_amount host_amount platform_commission "
    "experience_margin partner_cost platform_net_revenue",
)

DEFAULT_PRICING_RULES_2026: tuple[PricingRule, ...] = (
    PricingRule(
        "Lễ Vía Bà Chúa Xứ — Châu Đốc",
        "CHAU_DOC",
        5,
        date(2026, 6, 6),
        date(2026, 6, 12),
        Decimal("1.40"),
    ),
    PricingRule(
        "Cao điểm Tết Nguyên Đán 2026",
        None,
        5,
        date(2026, 2, 16),
        date(2026, 2, 19),
        Decimal("1.40"),
    ),
    PricingRule(
        "Tuần lễ Tết Nguyên Đán 2026",
        None,
        4,
        date(2026, 2, 14),
        date(2026, 2, 22),
        Decimal("1.35"),
    ),
    PricingRule(
        "Nghỉ lễ 30/04 – 01/05", None, 3, date(2026, 4, 30), date(2026, 5, 1), Decimal("1.30")
    ),
    PricingRule(
        "Lễ Vía Bà Chúa Xứ — Phân khu khác",
        None,
        2,
        date(2026, 6, 6),
        date(2026, 6, 12),
        Decimal("1.25"),
    ),
)


class VoucherValidationError(ValueError):
    def __init__(self, error_code: str, message: str) -> None:
        super().__init__(message)
        self.error_code = error_code


def to_decimal(value: Decimal | int | float | str) -> Decimal:
    return value if isinstance(value, Decimal) else Decimal(str(value))


def round_vnd(amount: Decimal | int | float | str) -> Decimal:
    return to_decimal(amount).quantize(ONE, rounding=ROUND_HALF_UP)


def to_vn_tz(dt: datetime) -> datetime:
    return dt.replace(tzinfo=VN_TZ) if dt.tzinfo is None else dt.astimezone(VN_TZ)


def _validate_rate(rate: Decimal, name: str) -> Decimal:
    if not (ZERO <= rate <= ONE):
        raise ValueError(f"{name} phải nằm trong [0.00, 1.00] (nhận: {rate})")
    return rate


def get_night_factor(
    stay_date: date,
    zone_code: str,
    pricing_rules: Sequence[PricingRule] = DEFAULT_PRICING_RULES_2026,
) -> tuple[Decimal, str]:
    """(hệ số MAX, tên quy tắc) của 1 đêm; tuyệt đối không nhân chồng."""
    if zone_code not in VALID_ZONES:
        raise ValueError(f"zone_code không hợp lệ: {zone_code}. Hợp lệ: {VALID_ZONES}")
    best = (
        (WEEKEND_MULTIPLIER, "Cuối tuần (Thứ 6 / Thứ 7)")
        if stay_date.weekday() in WEEKEND_WEEKDAYS
        else (WEEKDAY_MULTIPLIER, "Ngày thường")
    )
    for r in pricing_rules:
        if (
            r.start_date <= stay_date <= r.end_date
            and r.zone_code in (None, zone_code)
            and r.multiplier > best[0]
        ):
            best = (r.multiplier, r.rule_name)
    return best


def calculate_stay(
    base_price: Decimal | int | str,
    zone_code: str,
    check_in: date,
    check_out: date,
    pricing_rules: Sequence[PricingRule] = DEFAULT_PRICING_RULES_2026,
) -> list[NightQuote]:
    base = round_vnd(base_price)
    if base <= ZERO or check_out <= check_in:
        raise ValueError("base_price phải > 0 và check_out phải > check_in")
    return [
        NightQuote(d, base, f, round_vnd(base * f), name)
        for d in (check_in + timedelta(days=i) for i in range((check_out - check_in).days))
        for f, name in (get_night_factor(d, zone_code, pricing_rules),)
    ]


def calculate_experiences(
    items: Iterable[ExperienceItem],
) -> tuple[Decimal, Decimal, Decimal, list[ExperienceQuote]]:
    """(tổng tiền, hoa hồng Sàn, phần trả đối tác, chi tiết); mỗi dòng: platform_margin + partner_cost == subtotal."""
    quotes: list[ExperienceQuote] = []
    for it in items:
        unit, margin_rate = (
            round_vnd(it.unit_price),
            _validate_rate(to_decimal(it.margin_rate), "margin_rate"),
        )
        if it.quantity <= 0 or unit < ZERO:
            raise ValueError("quantity trải nghiệm phải > 0 và unit_price >= 0")
        subtotal = round_vnd(unit * it.quantity)
        partner = round_vnd(subtotal * (ONE - margin_rate))
        quotes.append(
            ExperienceQuote(
                it.experience_id,
                it.quantity,
                unit,
                subtotal,
                margin_rate,
                subtotal - partner,
                partner,
            )
        )
    return (
        sum((q.subtotal for q in quotes), ZERO),
        sum((q.platform_margin for q in quotes), ZERO),
        sum((q.partner_cost for q in quotes), ZERO),
        quotes,
    )


def max_voucher_discount_for_room(room_revenue: Decimal | int | str) -> Decimal:
    """Trần giảm giá = hoa hồng phòng của Sàn (rev - HALF_UP(rev * 0.85)) ~ 15% tiền phòng."""
    rev = round_vnd(room_revenue)
    if rev < ZERO:
        raise ValueError(f"room_revenue phải >= 0 (nhận: {rev})")
    return rev - round_vnd(rev * HOST_COMMISSION_RATE)


def validate_and_apply_voucher(
    voucher: Voucher,
    room_revenue: Decimal | int | str,
    experience_revenue: Decimal | int | str = ZERO,
    now: Optional[datetime] = None,
) -> Decimal:
    """Kiểm tra voucher và trả số tiền giảm. FIXED vượt trần => VoucherValidationError; PERCENT tự chặn trần."""
    room_rev, exp_rev, min_order = (
        round_vnd(room_revenue),
        round_vnd(experience_revenue),
        round_vnd(voucher.min_order),
    )
    check_time, valid_from, valid_to = (
        (to_vn_tz(now) if now else datetime.now(VN_TZ)),
        to_vn_tz(voucher.valid_from),
        to_vn_tz(voucher.valid_to),
    )
    if (
        room_rev < ZERO
        or exp_rev < ZERO
        or valid_to <= valid_from
        or voucher.usage_limit <= 0
        or voucher.used_count < 0
        or min_order < ZERO
    ):
        raise ValueError("Tham số doanh thu hoặc cấu hình Voucher không hợp lệ")
    for failed, code, msg in (
        (
            check_time < valid_from,
            "VOUCHER_NOT_STARTED",
            f"chưa tới thời gian hiệu lực ({valid_from.isoformat()})",
        ),
        (check_time > valid_to, "VOUCHER_EXPIRED", f"đã hết hạn ({valid_to.isoformat()})"),
        (
            voucher.used_count >= voucher.usage_limit,
            "VOUCHER_USAGE_EXCEEDED",
            f"đã hết lượt ({voucher.used_count}/{voucher.usage_limit})",
        ),
        (
            room_rev + exp_rev < min_order,
            "VOUCHER_MIN_ORDER_NOT_MET",
            f"đơn {room_rev + exp_rev} VNĐ chưa đạt tối thiểu {min_order} VNĐ",
        ),
    ):
        if failed:
            raise VoucherValidationError(code, f"Voucher {voucher.code} {msg}.")
    value, cap, dtype = (
        to_decimal(voucher.discount_value),
        max_voucher_discount_for_room(room_rev),
        voucher.discount_type.upper(),
    )
    if value <= ZERO:
        raise VoucherValidationError("VOUCHER_INVALID_VALUE", "Giá trị giảm giá phải > 0.")
    if dtype == "FIXED":
        if round_vnd(value) > cap:
            raise VoucherValidationError(
                "VOUCHER_EXCEEDS_PLATFORM_CAP",
                f"Voucher cố định {round_vnd(value)} VNĐ vượt trần 15% ({cap} VNĐ).",
            )
        return round_vnd(value)
    if dtype == "PERCENT":
        return min(round_vnd(room_rev * value / Decimal("100")), cap)
    raise VoucherValidationError(
        "VOUCHER_INVALID_TYPE", f"Loại voucher không hợp lệ: {voucher.discount_type}"
    )


def next_voucher_used_count(current_used_count: int, transition: str) -> int:
    """HOLD_CREATED +1; CANCELLED giữ nguyên; EXPIRED nhả 1 lượt."""
    if current_used_count < 0:
        raise ValueError(f"current_used_count phải >= 0 (nhận: {current_used_count})")
    deltas = {
        "HOLD_CREATED": current_used_count + 1,
        "CANCELLED": current_used_count,
        "EXPIRED": max(0, current_used_count - 1),
    }
    if transition.upper() not in deltas:
        raise ValueError(f"Trạng thái chuyển đổi voucher không hợp lệ: {transition}")
    return deltas[transition.upper()]


def calculate_booking_quote(
    base_price: Decimal | int | str,
    zone_code: str,
    check_in: date,
    check_out: date,
    experiences: Iterable[ExperienceItem] = (),
    voucher: Optional[Voucher] = None,
    now: Optional[datetime] = None,
    pricing_rules: Sequence[PricingRule] = DEFAULT_PRICING_RULES_2026,
) -> BookingQuote:
    nights = calculate_stay(base_price, zone_code, check_in, check_out, pricing_rules)
    room_rev = sum((n.night_price for n in nights), ZERO)
    exp_rev, exp_margin, partner, exp_quotes = calculate_experiences(experiences)
    discount = (
        validate_and_apply_voucher(voucher, room_rev, exp_rev, now) if voucher is not None else ZERO
    )
    return BookingQuote(
        len(nights),
        nights,
        exp_quotes,
        room_rev,
        exp_rev,
        exp_margin,
        partner,
        discount,
        room_rev + exp_rev - discount,
    )


def get_checkin_deadline(check_in: date) -> datetime:
    return datetime.combine(check_in, time(DEFAULT_CHECKIN_HOUR), tzinfo=VN_TZ)


def get_noshow_threshold(check_in: date) -> datetime:
    return datetime.combine(check_in, time(NOSHOW_HOUR), tzinfo=VN_TZ)


def calc_refund_rate(cancel_at: datetime, check_in: date) -> Decimal:
    """Hoàn phần phòng theo mốc 14:00 check_in: >=72h -> 0.80; >=24h -> 0.50; <24h -> 0.00."""
    rem = get_checkin_deadline(check_in) - to_vn_tz(cancel_at)
    return (
        Decimal("0.80")
        if rem >= timedelta(hours=72)
        else Decimal("0.50")
        if rem >= timedelta(hours=24)
        else Decimal("0.00")
    )


def can_mark_noshow(
    booking_status: str, checked_in_at: Optional[datetime], check_in: date, now: datetime
) -> bool:
    return (
        booking_status == "CONFIRMED"
        and checked_in_at is None
        and to_vn_tz(now) >= get_noshow_threshold(check_in)
    )


def _validate_base_financials(room: Decimal, exp: Decimal, voucher: Decimal) -> None:
    if room < ZERO or exp < ZERO or voucher < ZERO:
        raise ValueError(f"Doanh thu/voucher phải >= 0 (room={room}, exp={exp}, voucher={voucher})")
    cap = max_voucher_discount_for_room(room)
    if voucher > cap:
        raise ValueError(f"voucher_discount ({voucher} VNĐ) vượt trần 15% tiền phòng ({cap} VNĐ)")


def _split_room(room_retained: Decimal) -> tuple[Decimal, Decimal]:
    host = round_vnd(room_retained * HOST_COMMISSION_RATE)
    return host, room_retained - host  # ±1đ đẩy về Sàn


def assert_escrow_balanced(s: EscrowSettlement) -> None:
    """Đẳng thức bắt buộc: refund + host + platform_net + partner_cost == total_amount (lệch 0đ), Sàn không lỗ."""
    for name in s._fields:
        if (
            name not in {"status", "payout_type", "refund_rate", "experience_refund_rate"}
            and getattr(s, name) < ZERO
        ):
            raise AssertionError(f"VI PHẠM TÀI CHÍNH: {name} âm ({getattr(s, name)} VNĐ)")
    for ok, msg in (
        (
            s.refund_amount == s.room_refund_amount + s.experience_refund_amount,
            "Lệch tách hoàn tiền phòng/tour",
        ),
        (
            s.refund_amount + s.host_amount + s.platform_net_revenue + s.partner_cost
            == s.total_amount,
            f"Mất cân bằng Escrow (total={s.total_amount})",
        ),
        (s.host_amount + s.platform_commission == s.base_room_amount, "Lệch đối soát phòng 85/15"),
        (
            s.experience_margin + s.partner_cost == s.experience_retained_amount,
            "Lệch đối soát trải nghiệm",
        ),
    ):
        if not ok:
            raise AssertionError(msg)


def settle_completed_booking(
    room_revenue: Decimal | int | str,
    experience_revenue: Decimal | int | str = ZERO,
    experience_margin: Decimal | int | str = ZERO,
    voucher_discount: Decimal | int | str = ZERO,
) -> EscrowSettlement:
    """COMPLETED_STAY: Host 85% tiền phòng, Sàn 15% + hoa hồng tour - voucher."""
    room, exp, margin, voucher = (
        round_vnd(room_revenue),
        round_vnd(experience_revenue),
        round_vnd(experience_margin),
        round_vnd(voucher_discount),
    )
    _validate_base_financials(room, exp, voucher)
    if not (ZERO <= margin <= exp):
        raise ValueError(f"experience_margin ({margin}) phải nằm trong [0, {exp}]")
    host, commission = _split_room(room)
    s = EscrowSettlement(
        "COMPLETED",
        "COMPLETED_STAY",
        room,
        exp,
        voucher,
        room + exp - voucher,
        Decimal("0.00"),
        Decimal("0.00"),
        ZERO,
        ZERO,
        ZERO,
        room,
        exp,
        host,
        commission,
        margin,
        exp - margin,
        commission + margin - voucher,
    )
    assert_escrow_balanced(s)
    return s


def settle_cancelled_booking(
    room_revenue: Decimal | int | str,
    experience_revenue: Decimal | int | str = ZERO,
    voucher_discount: Decimal | int | str = ZERO,
    *,
    cancel_at: Optional[datetime] = None,
    check_in: Optional[date] = None,
    refund_rate: Optional[Decimal | str] = None,
    experience_refund_rate: Decimal | str = DEFAULT_CANCELLED_EXPERIENCE_REFUND_RATE,
    experience_margin_rate: Decimal | str = DEFAULT_EXPERIENCE_MARGIN_RATE,
    is_noshow: bool = False,
) -> EscrowSettlement:
    """CANCELLATION_RETAINED: tách phòng (hoàn 80/50/0%, phần giữ lại chia 85/15) và tour (hoàn riêng, phần giữ chia Đối tác/Sàn)."""
    room, exp, voucher = (
        round_vnd(room_revenue),
        round_vnd(experience_revenue),
        round_vnd(voucher_discount),
    )
    _validate_base_financials(room, exp, voucher)
    if is_noshow:
        room_rate = Decimal("0.00")
    elif refund_rate is not None:
        room_rate = _validate_rate(to_decimal(refund_rate), "refund_rate").quantize(
            CENT, rounding=ROUND_HALF_UP
        )
    elif cancel_at is not None and check_in is not None:
        room_rate = calc_refund_rate(cancel_at, check_in)
    else:
        raise ValueError("Cần truyền (cancel_at, check_in) hoặc refund_rate hoặc is_noshow=True")
    exp_rate = _validate_rate(
        to_decimal(experience_refund_rate), "experience_refund_rate"
    ).quantize(CENT, rounding=ROUND_HALF_UP)
    margin_rate = _validate_rate(to_decimal(experience_margin_rate), "experience_margin_rate")
    net_room, exp_refund = room - voucher, round_vnd(exp * exp_rate)
    room_refund = round_vnd(net_room * room_rate)
    room_retained, exp_retained = net_room - room_refund, exp - exp_refund
    host, commission = _split_room(room_retained)
    partner_cost = round_vnd(exp_retained * (ONE - margin_rate))
    exp_margin = exp_retained - partner_cost
    s = EscrowSettlement(
        "CANCELLED",
        "CANCELLATION_RETAINED",
        room,
        exp,
        voucher,
        room + exp - voucher,
        room_rate,
        exp_rate,
        room_refund,
        exp_refund,
        room_refund + exp_refund,
        room_retained,
        exp_retained,
        host,
        commission,
        exp_margin,
        partner_cost,
        commission + exp_margin,
    )
    assert_escrow_balanced(s)
    return s
