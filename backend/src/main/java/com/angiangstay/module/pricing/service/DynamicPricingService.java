package com.angiangstay.module.pricing.service;

import com.angiangstay.common.enums.DiscountType;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.util.InputSanitizer;
import com.angiangstay.module.experience.entity.Experience;
import com.angiangstay.module.experience.repository.ExperienceRepository;
import com.angiangstay.module.homestay.entity.Homestay;
import com.angiangstay.module.homestay.entity.Room;
import com.angiangstay.module.homestay.repository.RoomRepository;
import com.angiangstay.module.marketing.entity.Voucher;
import com.angiangstay.module.marketing.repository.VoucherRepository;
import com.angiangstay.module.pricing.dto.*;
import com.angiangstay.module.pricing.entity.PricingRule;
import com.angiangstay.module.pricing.repository.PricingRuleRepository;
import com.angiangstay.module.zone.entity.Zone;
import com.angiangstay.module.zone.repository.ZoneRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

/**
 * Thuật toán Định giá linh hoạt, Trải nghiệm & Voucher chuẩn hóa khớp 100% (0 VNĐ sai lệch)
 * với docs/kpi-dictionary.md và 17 Golden Test Cases (data-seed/golden_test_cases.json).
 */
@Service
@RequiredArgsConstructor
public class DynamicPricingService {

    public static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    public static final BigDecimal HOST_SHARE_RATE = new BigDecimal("0.85");
    public static final BigDecimal ONE_HUNDRED = new BigDecimal("100");
    public static final BigDecimal FACTOR_NORMAL = new BigDecimal("1.00");
    public static final BigDecimal FACTOR_WEEKEND = new BigDecimal("1.20");

    private final PricingRuleRepository pricingRuleRepository;
    private final RoomRepository roomRepository;
    private final ExperienceRepository experienceRepository;
    private final VoucherRepository voucherRepository;
    private final ZoneRepository zoneRepository;

    /**
     * Làm tròn chuẩn HALF_UP đến hàng đơn vị 1 VNĐ (scale = 0, chuẩn lưu DECIMAL(12,2)).
     */
    public static BigDecimal roundVnd(BigDecimal amount) {
        if (amount == null) {
            return BigDecimal.ZERO;
        }
        return amount.setScale(0, RoundingMode.HALF_UP);
    }

    /**
     * Tính hệ số giá động cho 01 đêm (chỉ lấy 01 hệ số MAX giữa Cuối tuần và bảng pricing_rules, không nhân chồng).
     */
    public NightPriceBreakdown calculateNightPrice(
            LocalDate stayDate,
            BigDecimal basePrice,
            Long zoneId
    ) {
        BigDecimal bestFactor = FACTOR_NORMAL;
        String appliedRule = "Ngày thường";

        // 1. Cuối tuần (đêm Thứ Sáu, Thứ Bảy) -> x1.20
        DayOfWeek dow = stayDate.getDayOfWeek();
        if (dow == DayOfWeek.FRIDAY || dow == DayOfWeek.SATURDAY) {
            if (FACTOR_WEEKEND.compareTo(bestFactor) > 0) {
                bestFactor = FACTOR_WEEKEND;
                appliedRule = "Cuối tuần (Thứ 6 / Thứ 7)";
            }
        }

        // 2. Đối chiếu các quy tắc lễ/mùa vụ cấu hình động trong bảng pricing_rules
        if (zoneId != null) {
            List<PricingRule> dbRules = pricingRuleRepository.findApplicableRules(zoneId, stayDate);
            for (PricingRule rule : dbRules) {
                if (rule.getMultiplier().compareTo(bestFactor) > 0) {
                    bestFactor = rule.getMultiplier();
                    appliedRule = rule.getRuleName();
                }
            }
        }

        BigDecimal nightPrice = roundVnd(basePrice.multiply(bestFactor));
        return NightPriceBreakdown.builder()
                .stayDate(stayDate)
                .basePrice(roundVnd(basePrice))
                .factor(bestFactor.setScale(2, RoundingMode.HALF_UP))
                .nightPrice(nightPrice)
                .appliedRule(appliedRule)
                .build();
    }

    /**
     * Tính chi tiết toàn bộ các đêm trong nửa khoảng [checkIn, checkOut).
     */
    public List<NightPriceBreakdown> calculateStayNights(
            LocalDate checkIn,
            LocalDate checkOut,
            BigDecimal basePrice,
            Long zoneId
    ) {
        if (checkIn == null || checkOut == null || !checkOut.isAfter(checkIn)) {
            throw new BusinessException("INVALID_DATE_RANGE", "Ngày trả phòng (checkOut) phải sau ngày nhận phòng (checkIn)");
        }
        List<NightPriceBreakdown> nights = new ArrayList<>();
        for (LocalDate d = checkIn; d.isBefore(checkOut); d = d.plusDays(1)) {
            nights.add(calculateNightPrice(d, basePrice, zoneId));
        }
        return nights;
    }

    /**
     * Tính chi phí đối tác và biên lợi nhuận Sàn cho 01 mục trải nghiệm (±1đ đẩy về Sàn).
     */
    public ExperienceCalcResult calculateExperienceItem(BigDecimal unitPrice, int quantity, BigDecimal marginRate) {
        BigDecimal subtotal = roundVnd(unitPrice.multiply(BigDecimal.valueOf(quantity)));
        BigDecimal partnerRate = BigDecimal.ONE.subtract(marginRate);
        BigDecimal partnerCost = roundVnd(subtotal.multiply(partnerRate));
        BigDecimal platformMargin = subtotal.subtract(partnerCost);
        return new ExperienceCalcResult(subtotal, partnerCost, platformMargin);
    }

    /**
     * Kiểm tra điều kiện Voucher và tính số tiền giảm (tự chặn trần <= 15% room_revenue để Sàn không lỗ).
     */
    public BigDecimal calculateVoucherDiscount(
            Voucher voucher,
            BigDecimal roomRevenue,
            BigDecimal experienceRevenue,
            LocalDateTime nowVn
    ) {
        if (voucher == null) {
            return BigDecimal.ZERO;
        }
        if (nowVn.isBefore(voucher.getValidFrom())) {
            throw new BusinessException("VOUCHER_NOT_STARTED", "Mã khuyến mãi chưa đến thời gian áp dụng");
        }
        if (nowVn.isAfter(voucher.getValidTo())) {
            throw new BusinessException("VOUCHER_EXPIRED", "Mã khuyến mãi đã hết hạn");
        }
        if (voucher.getUsedCount() >= voucher.getUsageLimit()) {
            throw new BusinessException("VOUCHER_OUT_OF_QUOTA", "Mã khuyến mãi đã hết lượt sử dụng");
        }

        BigDecimal grossAmount = roomRevenue.add(experienceRevenue);
        if (grossAmount.compareTo(voucher.getMinOrder()) < 0) {
            throw new BusinessException("VOUCHER_MIN_ORDER_NOT_MET",
                    "Tổng đơn tối thiểu để dùng mã " + voucher.getCode() + " là " + roundVnd(voucher.getMinOrder()) + " VNĐ");
        }

        // Trần giảm giá tối đa = 15% tiền phòng (chính xác đến 1đ theo quy ước ±1đ đẩy về Sàn)
        BigDecimal hostRoomBase85 = roundVnd(roomRevenue.multiply(HOST_SHARE_RATE));
        BigDecimal maxVoucherCap = roomRevenue.subtract(hostRoomBase85);

        if (voucher.getDiscountType() == DiscountType.FIXED) {
            BigDecimal fixedDiscount = roundVnd(voucher.getDiscountValue());
            if (fixedDiscount.compareTo(maxVoucherCap) > 0) {
                throw new BusinessException("VOUCHER_EXCEEDS_PLATFORM_CAP",
                        "Giá trị Voucher vượt quá giới hạn hoa hồng 15% tiền phòng (" + maxVoucherCap + " VNĐ)");
            }
            return fixedDiscount;
        } else {
            BigDecimal rawDiscount = roundVnd(
                    roomRevenue.multiply(voucher.getDiscountValue()).divide(ONE_HUNDRED, 6, RoundingMode.HALF_UP)
            );
            return rawDiscount.min(maxVoucherCap);
        }
    }

    @Transactional(readOnly = true)
    public PricePreviewResponse previewPrice(PricePreviewRequest request) {
        Room room = roomRepository.findById(request.getRoomId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phòng id=" + request.getRoomId()));
        Homestay homestay = room.getRoomType().getHomestay();
        Zone zone = homestay.getZone();

        List<NightPriceBreakdown> nights = calculateStayNights(
                request.getCheckIn(),
                request.getCheckOut(),
                room.getRoomType().getBasePrice(),
                zone.getId()
        );
        BigDecimal roomRevenue = nights.stream()
                .map(NightPriceBreakdown::getNightPrice)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal experienceRevenue = BigDecimal.ZERO;
        if (request.getExperiences() != null) {
            for (PricePreviewRequest.ExperienceItemRequest item : request.getExperiences()) {
                Experience exp = experienceRepository.findById(item.getExperienceId())
                        .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                        .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy trải nghiệm id=" + item.getExperienceId()));
                ExperienceCalcResult calc = calculateExperienceItem(exp.getPrice(), item.getQuantity(), exp.getMarginRate());
                experienceRevenue = experienceRevenue.add(calc.subtotal());
            }
        }

        Voucher voucher = null;
        BigDecimal voucherDiscount = BigDecimal.ZERO;
        if (request.getVoucherCode() != null && !request.getVoucherCode().isBlank()) {
            voucher = voucherRepository.findByCodeIgnoreCase(request.getVoucherCode().trim())
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy mã Voucher: " + request.getVoucherCode()));
            voucherDiscount = calculateVoucherDiscount(voucher, roomRevenue, experienceRevenue, LocalDateTime.now(VN_ZONE));
        }

        BigDecimal totalAmount = roomRevenue.add(experienceRevenue).subtract(voucherDiscount);
        return PricePreviewResponse.builder()
                .roomId(room.getId())
                .roomCode(room.getRoomCode())
                .roomTypeName(room.getRoomType().getName())
                .homestayName(homestay.getName())
                .checkIn(request.getCheckIn())
                .checkOut(request.getCheckOut())
                .nights(nights.size())
                .nightBreakdowns(nights)
                .roomRevenue(roomRevenue)
                .experienceRevenue(experienceRevenue)
                .voucherCode(voucher != null ? voucher.getCode() : null)
                .voucherDiscount(voucherDiscount)
                .totalAmount(totalAmount)
                .build();
    }

    // =========================================================================
    // ADMIN CRUD CHO PRICING_RULES
    // =========================================================================

    @Transactional(readOnly = true)
    public List<PricingRuleResponse> listPricingRules() {
        return pricingRuleRepository.findAll(Sort.by(Sort.Direction.DESC, "priority").and(Sort.by("startDate")))
                .stream()
                .map(PricingRuleResponse::from)
                .toList();
    }

    @Transactional
    public PricingRuleResponse createPricingRule(PricingRuleRequest request) {
        if (request.getEndDate().isBefore(request.getStartDate())) {
            throw new BusinessException("INVALID_DATE_RANGE", "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu");
        }
        Zone zone = request.getZoneId() != null
                ? zoneRepository.findById(request.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + request.getZoneId()))
                : null;

        PricingRule rule = PricingRule.builder()
                .zone(zone)
                .ruleName(InputSanitizer.sanitizePlainText(request.getRuleName()))
                .priority(request.getPriority())
                .startDate(request.getStartDate())
                .endDate(request.getEndDate())
                .multiplier(request.getMultiplier())
                .build();
        return PricingRuleResponse.from(pricingRuleRepository.save(rule));
    }

    @Transactional
    public void deletePricingRule(Long id) {
        if (!pricingRuleRepository.existsById(id)) {
            throw new ResourceNotFoundException("Không tìm thấy quy tắc giá id=" + id);
        }
        pricingRuleRepository.deleteById(id);
    }

    public record ExperienceCalcResult(BigDecimal subtotal, BigDecimal partnerCost, BigDecimal platformMargin) {}
}
