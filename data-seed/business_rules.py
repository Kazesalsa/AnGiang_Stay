"""Bộ luật nghiệp vụ & Máy tính tài chính chuẩn (AnGiangStay — Single Source of Truth).

Chịu trách nhiệm chuẩn hóa toàn bộ công thức cho cả SV1 (Java Backend) và TV3 (Data Seed):
1. Giá động từng đêm: Lấy MAX hệ số, tuyệt đối không nhân chồng.
2. Voucher bảo vệ Sàn không bao giờ lỗ: Trần <= 15% × room_revenue (FIXED vượt trần báo lỗi,
   PERCENT tự chặn trần 15%); CANCELLED không hoàn lượt, EXPIRED nhả lượt.
3. Mốc giờ hủy & No-show theo UTC+7 (14:00 check_in cho 80%/50%/0%; 22:00 check_in cho No-show).
4. Tách bạch hoàn tiền & phân bổ Escrow giữa Phòng (Host 85% / Sàn 15%) và Trải nghiệm
   (Đối tác tour / Sàn theo chính sách hủy riêng), kiểm tra chặt dữ liệu đầu vào và
   đảm bảo đẳng thức cân bằng tuyệt đối (lệch = 0 VNĐ, ±1đ đẩy về Sàn).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Iterable, Optional, Sequence

# ============================================================================
# 1. HẰNG SỐ HỆ THỐNG (KHỚP application.yml & docs/kpi-dictionary.md)
# ============================================================================

VN_TZ = timezone(timedelta(hours=7), name="Asia/Ho_Chi_Minh")

DEFAULT_CHECKIN_HOUR = 14
NOSHOW_HOUR = 22
HOLD_DURATION_MINUTES = 15

HOST_COMMISSION_RATE = Decimal("0.85")
PLATFORM_COMMISSION_RATE = Decimal("0.15")
MAX_VOUCHER_ROOM_RATE = Decimal("0.15")
DEFAULT_EXPERIENCE_MARGIN_RATE = Decimal("0.20")
DEFAULT_CANCELLED_EXPERIENCE_REFUND_RATE = Decimal("1.00")

VALID_ZONES = ("CHAU_DOC", "TINH_BIEN", "TRI_TON", "LONG_XUYEN")

WEEKEND_WEEKDAYS = (4, 5)  # Thứ Sáu (4), Thứ Bảy (5)
WEEKEND_MULTIPLIER = Decimal("1.20")
WEEKDAY_MULTIPLIER = Decimal("1.00")

ONE_VND = Decimal("1")
ZERO = Decimal("0")
ONE = Decimal("1")


# ============================================================================
# 2. TIỆN ÍCH LÀM TRÒN & MÚI GIỜ UTC+7
# ============================================================================

def to_decimal(value: Decimal | int | float | str) -> Decimal:
    """Chuyển đổi an toàn sang Decimal (qua str để tránh sai số nhị phân float)."""
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value))


def round_vnd(amount: Decimal | int | float | str) -> Decimal:
    """Làm tròn ROUND_HALF_UP đến đúng 1 VNĐ."""
    return to_decimal(amount).quantize(ONE_VND, rounding=ROUND_HALF_UP)


def to_vn_tz(dt: datetime) -> datetime:
    """Chuẩn hóa datetime về UTC+7 (nếu naive thì hiểu là giờ địa phương UTC+7)."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=VN_TZ)
    return dt.astimezone(VN_TZ)


# ============================================================================
# 3. DỮ LIỆU & QUY TẮC GIÁ ĐỘNG TỪNG ĐÊM (MỤC 3.3)
# ============================================================================

@dataclass(frozen=True)
class PricingRule:
    """Bản ghi quy tắc giá động (tương ứng bảng pricing_rules)."""
    rule_name: str
    zone_code: Optional[str]  # None = áp dụng toàn tỉnh An Giang
    priority: int             # 1..5
    start_date: date
    end_date: date
    multiplier: Decimal


DEFAULT_PRICING_RULES_2026: tuple[PricingRule, ...] = (
    PricingRule(
        rule_name="Lễ Vía Bà Chúa Xứ — Châu Đốc",
        zone_code="CHAU_DOC",
        priority=5,
        start_date=date(2026, 6, 6),
        end_date=date(2026, 6, 12),
        multiplier=Decimal("1.40"),
    ),
    PricingRule(
        rule_name="Cao điểm Tết Nguyên Đán 2026",
        zone_code=None,
        priority=5,
        start_date=date(2026, 2, 16),
        end_date=date(2026, 2, 19),
        multiplier=Decimal("1.40"),
    ),
    PricingRule(
        rule_name="Tuần lễ Tết Nguyên Đán 2026",
        zone_code=None,
        priority=4,
        start_date=date(2026, 2, 14),
        end_date=date(2026, 2, 22),
        multiplier=Decimal("1.35"),
    ),
    PricingRule(
        rule_name="Nghỉ lễ 30/04 – 01/05",
        zone_code=None,
        priority=3,
        start_date=date(2026, 4, 30),
        end_date=date(2026, 5, 1),
        multiplier=Decimal("1.30"),
    ),
    PricingRule(
        rule_name="Lễ Vía Bà Chúa Xứ — Phân khu khác",
        zone_code=None,
        priority=2,
        start_date=date(2026, 6, 6),
        end_date=date(2026, 6, 12),
        multiplier=Decimal("1.25"),
    ),
)


@dataclass(frozen=True)
class NightQuote:
    """Chi tiết giá của 1 đêm lưu trú (tương ứng 1 dòng bảng booking_nights)."""
    stay_date: date
    base_price: Decimal
    factor: Decimal
    night_price: Decimal
    applied_rule: str


def get_night_factor(
    stay_date: date,
    zone_code: str,
    pricing_rules: Sequence[PricingRule] = DEFAULT_PRICING_RULES_2026,
    weekend_weekdays: Sequence[int] = WEEKEND_WEEKDAYS,
    weekend_multiplier: Decimal = WEEKEND_MULTIPLIER,
) -> tuple[Decimal, str]:
    """Trả về (hệ số MAX, tên quy tắc) cho 1 đêm tại phân khu zone_code.

    Nguyên tắc Mục 3.3: Luôn lấy 01 hệ số lớn nhất (MAX), tuyệt đối KHÔNG nhân chồng.
    """
    if zone_code not in VALID_ZONES:
        raise ValueError(f"zone_code không hợp lệ: {zone_code}. Hợp lệ: {VALID_ZONES}")

    best_factor = WEEKDAY_MULTIPLIER
    best_rule = "Ngày thường"

    if stay_date.weekday() in weekend_weekdays and weekend_multiplier > best_factor:
        best_factor = to_decimal(weekend_multiplier)
        best_rule = "Cuối tuần (Thứ 6 / Thứ 7)"

    for rule in pricing_rules:
        if rule.start_date <= stay_date <= rule.end_date:
            if rule.zone_code is None or rule.zone_code == zone_code:
                if rule.multiplier > best_factor:
                    best_factor = rule.multiplier
                    best_rule = rule.rule_name

    return best_factor, best_rule


def calculate_stay(
    base_price: Decimal | int | str,
    zone_code: str,
    check_in: date,
    check_out: date,
    pricing_rules: Sequence[PricingRule] = DEFAULT_PRICING_RULES_2026,
) -> list[NightQuote]:
    """Tính giá từng đêm trong nửa khoảng [check_in, check_out)."""
    base = round_vnd(base_price)
    if base <= ZERO:
        raise ValueError("base_price phải lớn hơn 0")
    if check_out <= check_in:
        raise ValueError("check_out phải lớn hơn check_in")

    nights_count = (check_out - check_in).days
    quotes: list[NightQuote] = []
    for offset in range(nights_count):
        stay_date = check_in + timedelta(days=offset)
        factor, applied_rule = get_night_factor(stay_date, zone_code, pricing_rules)
        night_price = round_vnd(base * factor)
        quotes.append(
            NightQuote(
                stay_date=stay_date,
                base_price=base,
                factor=factor,
                night_price=night_price,
                applied_rule=applied_rule,
            )
        )
    return quotes


# ============================================================================
# 4. TRẢI NGHIỆM BẢN ĐỊA (BOOKING_EXPERIENCES)
# ============================================================================

@dataclass(frozen=True)
class ExperienceItem:
    """Đầu vào 1 dịch vụ trải nghiệm đính kèm đơn phòng."""
    experience_id: int
    quantity: int
    unit_price: Decimal
    margin_rate: Decimal = DEFAULT_EXPERIENCE_MARGIN_RATE


@dataclass(frozen=True)
class ExperienceQuote:
    """Kết quả tính tiền cho 1 dòng booking_experiences."""
    experience_id: int
    quantity: int
    unit_price: Decimal
    subtotal: Decimal
    margin_rate_snapshot: Decimal
    platform_margin: Decimal
    partner_cost: Decimal


def calculate_experiences(
    items: Iterable[ExperienceItem],
) -> tuple[Decimal, Decimal, Decimal, list[ExperienceQuote]]:
    """Tính tổng tiền trải nghiệm, hoa hồng Sàn và phần trả đối tác tour.

    Đảm bảo trên từng dòng: platform_margin + partner_cost == subtotal (0đ lệch).
    """
    quotes: list[ExperienceQuote] = []
    total_revenue = ZERO
    total_margin = ZERO
    total_partner_cost = ZERO

    for item in items:
        if item.quantity <= 0:
            raise ValueError("quantity của trải nghiệm phải > 0")
        unit_price = round_vnd(item.unit_price)
        if unit_price < ZERO:
            raise ValueError("unit_price của trải nghiệm phải >= 0")
        margin_rate = to_decimal(item.margin_rate)
        if not (ZERO <= margin_rate <= ONE):
            raise ValueError("margin_rate phải nằm trong [0.00, 1.00]")

        subtotal = round_vnd(unit_price * item.quantity)
        partner_cost = round_vnd(subtotal * (ONE - margin_rate))
        platform_margin = subtotal - partner_cost  # ±1đ đẩy về Sàn

        quotes.append(
            ExperienceQuote(
                experience_id=item.experience_id,
                quantity=item.quantity,
                unit_price=unit_price,
                subtotal=subtotal,
                margin_rate_snapshot=margin_rate,
                platform_margin=platform_margin,
                partner_cost=partner_cost,
            )
        )
        total_revenue += subtotal
        total_margin += platform_margin
        total_partner_cost += partner_cost

    return total_revenue, total_margin, total_partner_cost, quotes


# ============================================================================
# 5. VOUCHER — BẢO VỆ SÀN KHÔNG BAO GIỜ LỖ
# ============================================================================

class VoucherValidationError(ValueError):
    """Lỗi nghiệp vụ khi mã Voucher không hợp lệ hoặc vượt trần bảo vệ Sàn."""

    def __init__(self, error_code: str, message: str) -> None:
        super().__init__(message)
        self.error_code = error_code


@dataclass(frozen=True)
class Voucher:
    """Thông tin mã khuyến mãi (tương ứng bảng vouchers)."""
    code: str
    discount_type: str       # 'FIXED' hoặc 'PERCENT'
    discount_value: Decimal
    min_order: Decimal
    usage_limit: int
    used_count: int
    valid_from: datetime
    valid_to: datetime


def max_voucher_discount_for_room(room_revenue: Decimal | int | str) -> Decimal:
    """Trần giảm giá tối đa của Voucher để Sàn không bao giờ lỗ trên tiền phòng.

    Bằng chính xác phần hoa hồng phòng của Sàn (room_revenue - HALF_UP(room_revenue * 0.85)),
    tương đương 15% × room_revenue và chặn cả trường hợp lẻ ±1đ.
    """
    rev = round_vnd(room_revenue)
    if rev < ZERO:
        raise ValueError(f"room_revenue phải >= 0 (nhận: {rev})")
    host_share = round_vnd(rev * HOST_COMMISSION_RATE)
    return rev - host_share


def validate_and_apply_voucher(
    voucher: Voucher,
    room_revenue: Decimal | int | str,
    experience_revenue: Decimal | int | str = ZERO,
    now: Optional[datetime] = None,
) -> Decimal:
    """Kiểm tra tính hợp lệ và tính số tiền giảm giá (VNĐ) của Voucher.

    - FIXED: nếu discount_value > max_cap (15% × room_revenue) -> raise VoucherValidationError.
    - PERCENT: tự động chặn trần tại max_cap (15% × room_revenue).
    """
    room_rev = round_vnd(room_revenue)
    exp_rev = round_vnd(experience_revenue)
    if room_rev < ZERO or exp_rev < ZERO:
        raise ValueError("room_revenue và experience_revenue phải >= 0")
    gross_amount = room_rev + exp_rev

    check_time = to_vn_tz(now) if now is not None else datetime.now(VN_TZ)
    valid_from = to_vn_tz(voucher.valid_from)
    valid_to = to_vn_tz(voucher.valid_to)

    if valid_to <= valid_from:
        raise ValueError("Voucher không hợp lệ: valid_to phải lớn hơn valid_from")
    if voucher.usage_limit <= 0 or voucher.used_count < 0:
        raise ValueError("Voucher không hợp lệ: usage_limit phải > 0 và used_count >= 0")
    min_order = round_vnd(voucher.min_order)
    if min_order < ZERO:
        raise ValueError("Voucher không hợp lệ: min_order phải >= 0")

    if check_time < valid_from:
        raise VoucherValidationError(
            "VOUCHER_NOT_STARTED",
            f"Voucher {voucher.code} chưa tới thời gian hiệu lực ({valid_from.isoformat()}).",
        )
    if check_time > valid_to:
        raise VoucherValidationError(
            "VOUCHER_EXPIRED",
            f"Voucher {voucher.code} đã hết hạn ({valid_to.isoformat()}).",
        )
    if voucher.used_count >= voucher.usage_limit:
        raise VoucherValidationError(
            "VOUCHER_USAGE_EXCEEDED",
            f"Voucher {voucher.code} đã hết lượt sử dụng ({voucher.used_count}/{voucher.usage_limit}).",
        )
    if gross_amount < min_order:
        raise VoucherValidationError(
            "VOUCHER_MIN_ORDER_NOT_MET",
            f"Đơn hàng {gross_amount} VNĐ chưa đạt giá trị tối thiểu {min_order} VNĐ.",
        )

    max_cap = max_voucher_discount_for_room(room_rev)
    discount_val = to_decimal(voucher.discount_value)
    if discount_val <= ZERO:
        raise VoucherValidationError("VOUCHER_INVALID_VALUE", "Giá trị giảm giá phải > 0.")

    dtype = voucher.discount_type.upper()
    if dtype == "FIXED":
        fixed_amount = round_vnd(discount_val)
        if fixed_amount > max_cap:
            raise VoucherValidationError(
                "VOUCHER_EXCEEDS_PLATFORM_CAP",
                f"Voucher cố định {fixed_amount} VNĐ vượt trần bảo vệ Sàn ({max_cap} VNĐ = 15% tiền phòng).",
            )
        return fixed_amount

    if dtype == "PERCENT":
        raw_discount = round_vnd(room_rev * discount_val / Decimal("100"))
        return min(raw_discount, max_cap)

    raise VoucherValidationError("VOUCHER_INVALID_TYPE", f"Loại voucher không hợp lệ: {voucher.discount_type}")


def next_voucher_used_count(current_used_count: int, transition: str) -> int:
    """Cập nhật lượt dùng Voucher theo vòng đời đơn:

    - 'HOLD_CREATED': tăng 1 lượt khi tạo PENDING_HOLD.
    - 'CANCELLED': KHÔNG hoàn lượt (đơn đã thanh toán rồi mới hủy).
    - 'EXPIRED': nhả lại 1 lượt (hết 15p giữ chỗ chưa thanh toán).

    Lưu ý cho SV1 (Backend): cần gắn kiểm tra idempotency theo booking_id trong DB transaction
    để tránh trừ/nhả trùng khi API hoặc cronjob được gọi lặp lại.
    """
    if current_used_count < 0:
        raise ValueError(f"current_used_count phải >= 0 (nhận: {current_used_count})")
    t = transition.upper()
    if t == "HOLD_CREATED":
        return current_used_count + 1
    if t == "CANCELLED":
        return current_used_count
    if t == "EXPIRED":
        return max(0, current_used_count - 1)
    raise ValueError(f"Trạng thái chuyển đổi voucher không hợp lệ: {transition}")


# ============================================================================
# 6. BÁO GIÁ TỔNG ĐƠN HÀNG (PRICE QUOTE)
# ============================================================================

@dataclass(frozen=True)
class BookingQuote:
    """Báo giá đầy đủ trước khi thanh toán (khớp cột bảng bookings)."""
    nights: int
    night_breakdown: list[NightQuote]
    experience_breakdown: list[ExperienceQuote]
    room_revenue: Decimal
    experience_revenue: Decimal
    experience_margin: Decimal
    partner_cost_if_completed: Decimal
    voucher_discount: Decimal
    total_amount: Decimal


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
    """Tính trọn gói tiền phòng từng đêm, trải nghiệm kèm và Voucher."""
    night_quotes = calculate_stay(base_price, zone_code, check_in, check_out, pricing_rules)
    room_revenue = sum((n.night_price for n in night_quotes), ZERO)

    exp_revenue, exp_margin, partner_cost, exp_quotes = calculate_experiences(experiences)

    voucher_discount = ZERO
    if voucher is not None:
        voucher_discount = validate_and_apply_voucher(
            voucher=voucher,
            room_revenue=room_revenue,
            experience_revenue=exp_revenue,
            now=now,
        )

    total_amount = room_revenue + exp_revenue - voucher_discount

    return BookingQuote(
        nights=len(night_quotes),
        night_breakdown=night_quotes,
        experience_breakdown=exp_quotes,
        room_revenue=room_revenue,
        experience_revenue=exp_revenue,
        experience_margin=exp_margin,
        partner_cost_if_completed=partner_cost,
        voucher_discount=voucher_discount,
        total_amount=total_amount,
    )


# ============================================================================
# 7. MỐC GIỜ HỦY & NO-SHOW (UTC+7)
# ============================================================================

def get_checkin_deadline(check_in: date) -> datetime:
    """Mốc chuẩn 14:00:00 (UTC+7) ngày check_in để đếm ngược hoàn tiền."""
    return datetime.combine(check_in, time(DEFAULT_CHECKIN_HOUR, 0, 0), tzinfo=VN_TZ)


def get_noshow_threshold(check_in: date) -> datetime:
    """Mốc 22:00:00 (UTC+7) ngày check_in — thời điểm sớm nhất Host được bấm No-show."""
    return datetime.combine(check_in, time(NOSHOW_HOUR, 0, 0), tzinfo=VN_TZ)


def calc_refund_rate(cancel_at: datetime, check_in: date) -> Decimal:
    """Tính tỷ lệ hoàn tiền phòng dựa trên mốc 14:00 UTC+7 ngày check_in:

    - >= 72 giờ: 0.80 (hoàn 80%)
    - 24 đến < 72 giờ: 0.50 (hoàn 50%)
    - < 24 giờ: 0.00 (hoàn 0%)
    """
    cancel_vn = to_vn_tz(cancel_at)
    deadline = get_checkin_deadline(check_in)
    remaining = deadline - cancel_vn

    if remaining >= timedelta(hours=72):
        return Decimal("0.80")
    if remaining >= timedelta(hours=24):
        return Decimal("0.50")
    return Decimal("0.00")


def can_mark_noshow(
    booking_status: str,
    checked_in_at: Optional[datetime],
    check_in: date,
    now: datetime,
) -> bool:
    """Kiểm tra Host có được phép bấm No-show không (từ 22:00 UTC+7 ngày check_in trở đi)."""
    if booking_status != "CONFIRMED":
        return False
    if checked_in_at is not None:
        return False
    return to_vn_tz(now) >= get_noshow_threshold(check_in)


# ============================================================================
# 8. VALIDATION ĐẦU VÀO TÀI CHÍNH & ĐỐI SOÁT ESCROW 85/15 (TÁCH PHÒNG / TOUR)
# ============================================================================

def _validate_base_financials(
    room_revenue: Decimal,
    experience_revenue: Decimal,
    voucher_discount: Decimal,
) -> None:
    """Kiểm tra chặt các ràng buộc tài chính cơ bản trước khi đối soát."""
    if room_revenue < ZERO:
        raise ValueError(f"room_revenue phải >= 0 (nhận: {room_revenue})")
    if experience_revenue < ZERO:
        raise ValueError(f"experience_revenue phải >= 0 (nhận: {experience_revenue})")
    if voucher_discount < ZERO:
        raise ValueError(f"voucher_discount phải >= 0 (nhận: {voucher_discount})")

    max_cap = max_voucher_discount_for_room(room_revenue)
    if voucher_discount > max_cap:
        raise ValueError(
            f"voucher_discount ({voucher_discount} VNĐ) vượt trần hợp lệ "
            f"15% tiền phòng ({max_cap} VNĐ)"
        )


def _validate_rate(rate: Decimal, field_name: str) -> None:
    """Kiểm tra tỷ lệ nằm trong đoạn [0.00, 1.00]."""
    if not (ZERO <= rate <= ONE):
        raise ValueError(f"{field_name} phải nằm trong [0.00, 1.00] (nhận: {rate})")


@dataclass(frozen=True)
class EscrowSettlement:
    """Kết quả đối soát tài chính chuẩn cho 1 đơn hàng (tách bạch Phòng & Trải nghiệm)."""
    status: str                          # 'COMPLETED' hoặc 'CANCELLED'
    payout_type: str                     # 'COMPLETED_STAY' hoặc 'CANCELLATION_RETAINED'
    room_revenue: Decimal
    experience_revenue: Decimal
    voucher_discount: Decimal
    total_amount: Decimal
    refund_rate: Decimal                 # Tỷ lệ hoàn áp dụng cho phần tiền phòng thuần
    experience_refund_rate: Decimal      # Tỷ lệ hoàn áp dụng cho phần trải nghiệm (0.00 nếu COMPLETED)
    room_refund_amount: Decimal          # Hoàn khách phần phòng
    experience_refund_amount: Decimal    # Hoàn khách phần trải nghiệm
    refund_amount: Decimal               # Tổng hoàn khách = room_refund_amount + experience_refund_amount
    base_room_amount: Decimal            # Cột payouts.base_room_amount (chỉ phần tiền phòng đối soát Host)
    experience_retained_amount: Decimal  # Phần tiền trải nghiệm giữ lại (0 nếu hoàn 100% tour)
    host_amount: Decimal                 # Cột payouts.host_amount (85% phần phòng, HALF_UP)
    platform_commission: Decimal         # Cột payouts.platform_commission (15% phần phòng + ±1đ)
    experience_margin: Decimal           # Hoa hồng Sàn từ trải nghiệm
    partner_cost: Decimal                # Phần trả đối tác trải nghiệm
    platform_net_revenue: Decimal        # Lãi ròng thực nhận của Sàn


def assert_escrow_balanced(settlement: EscrowSettlement) -> None:
    """Kiểm định đẳng thức cân bằng tiền tuyệt đối (lệch = 0 VNĐ) và Sàn không lỗ.

    Đẳng thức bắt buộc:
      refund_amount + host_amount + platform_net_revenue + partner_cost == total_amount
    """
    non_negative_fields = {
        "room_revenue": settlement.room_revenue,
        "experience_revenue": settlement.experience_revenue,
        "voucher_discount": settlement.voucher_discount,
        "total_amount": settlement.total_amount,
        "room_refund_amount": settlement.room_refund_amount,
        "experience_refund_amount": settlement.experience_refund_amount,
        "refund_amount": settlement.refund_amount,
        "base_room_amount": settlement.base_room_amount,
        "experience_retained_amount": settlement.experience_retained_amount,
        "host_amount": settlement.host_amount,
        "platform_commission": settlement.platform_commission,
        "experience_margin": settlement.experience_margin,
        "partner_cost": settlement.partner_cost,
        "platform_net_revenue": settlement.platform_net_revenue,
    }
    for name, val in non_negative_fields.items():
        if val < ZERO:
            raise AssertionError(f"VI PHẠM TÀI CHÍNH: {name} không được âm ({val} VNĐ)")

    if settlement.refund_amount != settlement.room_refund_amount + settlement.experience_refund_amount:
        raise AssertionError(
            f"Lệch tách hoàn tiền: room_refund({settlement.room_refund_amount}) + "
            f"exp_refund({settlement.experience_refund_amount}) != refund_amount({settlement.refund_amount})"
        )

    distributed = (
        settlement.refund_amount
        + settlement.host_amount
        + settlement.platform_net_revenue
        + settlement.partner_cost
    )
    diff = distributed - settlement.total_amount
    if diff != ZERO:
        raise AssertionError(
            f"MẤT CÂN BẰNG ESCROW (lệch {diff} VNĐ): "
            f"refund({settlement.refund_amount}) + host({settlement.host_amount}) + "
            f"platform_net({settlement.platform_net_revenue}) + partner({settlement.partner_cost}) "
            f"= {distributed} != total_amount({settlement.total_amount})"
        )

    if settlement.host_amount + settlement.platform_commission != settlement.base_room_amount:
        raise AssertionError(
            f"Lệch đối soát phòng 85/15: host({settlement.host_amount}) + "
            f"commission({settlement.platform_commission}) != base_room_amount({settlement.base_room_amount})"
        )

    if settlement.experience_margin + settlement.partner_cost != settlement.experience_retained_amount:
        raise AssertionError(
            f"Lệch đối soát trải nghiệm: exp_margin({settlement.experience_margin}) + "
            f"partner_cost({settlement.partner_cost}) != experience_retained({settlement.experience_retained_amount})"
        )


def settle_completed_booking(
    room_revenue: Decimal | int | str,
    experience_revenue: Decimal | int | str = ZERO,
    experience_margin: Decimal | int | str = ZERO,
    voucher_discount: Decimal | int | str = ZERO,
) -> EscrowSettlement:
    """Đối soát Escrow 85/15 cho đơn COMPLETED (COMPLETED_STAY)."""
    room_rev = round_vnd(room_revenue)
    exp_rev = round_vnd(experience_revenue)
    exp_margin = round_vnd(experience_margin)
    voucher = round_vnd(voucher_discount)

    _validate_base_financials(room_rev, exp_rev, voucher)
    if exp_margin < ZERO or exp_margin > exp_rev:
        raise ValueError(
            f"experience_margin ({exp_margin}) phải nằm trong [0, experience_revenue={exp_rev}]"
        )

    total_amount = room_rev + exp_rev - voucher

    base_room_amount = room_rev
    host_amount = round_vnd(base_room_amount * HOST_COMMISSION_RATE)
    platform_commission = base_room_amount - host_amount  # ±1đ đẩy về Sàn

    partner_cost = exp_rev - exp_margin
    platform_net_revenue = platform_commission + exp_margin - voucher

    settlement = EscrowSettlement(
        status="COMPLETED",
        payout_type="COMPLETED_STAY",
        room_revenue=room_rev,
        experience_revenue=exp_rev,
        voucher_discount=voucher,
        total_amount=total_amount,
        refund_rate=Decimal("0.00"),
        experience_refund_rate=Decimal("0.00"),
        room_refund_amount=ZERO,
        experience_refund_amount=ZERO,
        refund_amount=ZERO,
        base_room_amount=base_room_amount,
        experience_retained_amount=exp_rev,
        host_amount=host_amount,
        platform_commission=platform_commission,
        experience_margin=exp_margin,
        partner_cost=partner_cost,
        platform_net_revenue=platform_net_revenue,
    )
    assert_escrow_balanced(settlement)
    return settlement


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
    """Đối soát Escrow cho đơn CANCELLED hoặc No-show (CANCELLATION_RETAINED) — TÁCH PHÒNG & TOUR.

    1. Phần tiền phòng thuần (net_room = room_revenue - voucher_discount):
       - Áp dụng mốc hoàn phòng (80% / 50% / 0%, hoặc 0% nếu No-show).
       - Chỉ phần tiền phòng giữ lại (room_retained) mới chia 85% Host / 15% Sàn.
    2. Phần tiền trải nghiệm (experience_revenue):
       - Áp dụng chính sách hoàn riêng (experience_refund_rate, mặc định 1.00 = hoàn 100%
         do tour chưa tổ chức -> partner_cost = 0).
       - Nếu có thỏa thuận giữ phí hủy tour (experience_refund_rate < 1.00), phần giữ lại được
         chia giữa Đối tác tour và Sàn theo experience_margin_rate — TUYỆT ĐỐI không cộng cho Host.
    3. Tổng hoàn khách: Refund_total = Refund_room + Refund_experience.
    """
    room_rev = round_vnd(room_revenue)
    exp_rev = round_vnd(experience_revenue)
    voucher = round_vnd(voucher_discount)

    _validate_base_financials(room_rev, exp_rev, voucher)

    if is_noshow:
        resolved_room_rate = Decimal("0.00")
    elif refund_rate is not None:
        raw_room_rate = to_decimal(refund_rate)
        _validate_rate(raw_room_rate, "refund_rate")
        resolved_room_rate = raw_room_rate.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    else:
        if cancel_at is None or check_in is None:
            raise ValueError("Cần truyền (cancel_at, check_in) hoặc refund_rate hoặc is_noshow=True")
        resolved_room_rate = calc_refund_rate(cancel_at, check_in)

    raw_exp_refund_rate = to_decimal(experience_refund_rate)
    _validate_rate(raw_exp_refund_rate, "experience_refund_rate")
    resolved_exp_refund_rate = raw_exp_refund_rate.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    resolved_exp_margin_rate = to_decimal(experience_margin_rate)
    _validate_rate(resolved_exp_margin_rate, "experience_margin_rate")

    total_amount = room_rev + exp_rev - voucher

    # 1) Phần Phòng: áp mốc hoàn phòng -> phần giữ lại chia 85% Host / 15% Sàn
    net_room = room_rev - voucher
    room_refund_amount = round_vnd(net_room * resolved_room_rate)
    room_retained_amount = net_room - room_refund_amount

    base_room_amount = room_retained_amount
    host_amount = round_vnd(base_room_amount * HOST_COMMISSION_RATE)
    platform_commission = base_room_amount - host_amount  # ±1đ đẩy về Sàn

    # 2) Phần Trải nghiệm: áp chính sách hoàn riêng -> phần giữ lại chia Đối tác / Sàn
    experience_refund_amount = round_vnd(exp_rev * resolved_exp_refund_rate)
    experience_retained_amount = exp_rev - experience_refund_amount
    partner_cost = round_vnd(experience_retained_amount * (ONE - resolved_exp_margin_rate))
    experience_margin = experience_retained_amount - partner_cost  # ±1đ đẩy về Sàn

    # 3) Tổng hợp
    refund_amount = room_refund_amount + experience_refund_amount
    platform_net_revenue = platform_commission + experience_margin

    settlement = EscrowSettlement(
        status="CANCELLED",
        payout_type="CANCELLATION_RETAINED",
        room_revenue=room_rev,
        experience_revenue=exp_rev,
        voucher_discount=voucher,
        total_amount=total_amount,
        refund_rate=resolved_room_rate,
        experience_refund_rate=resolved_exp_refund_rate,
        room_refund_amount=room_refund_amount,
        experience_refund_amount=experience_refund_amount,
        refund_amount=refund_amount,
        base_room_amount=base_room_amount,
        experience_retained_amount=experience_retained_amount,
        host_amount=host_amount,
        platform_commission=platform_commission,
        experience_margin=experience_margin,
        partner_cost=partner_cost,
        platform_net_revenue=platform_net_revenue,
    )
    assert_escrow_balanced(settlement)
    return settlement
