package com.angiangstay.module.pricing.service;

import com.angiangstay.common.enums.DiscountType;
import com.angiangstay.common.exception.*;
import com.angiangstay.module.experience.entity.Experience;
import com.angiangstay.module.experience.repository.ExperienceRepository;
import com.angiangstay.module.homestay.entity.Room;
import com.angiangstay.module.homestay.repository.RoomRepository;
import com.angiangstay.module.marketing.entity.Voucher;
import com.angiangstay.module.marketing.repository.VoucherRepository;
import com.angiangstay.module.pricing.dto.PricingDtos.*;
import com.angiangstay.module.pricing.entity.PricingRule;
import com.angiangstay.module.pricing.repository.PricingRuleRepository;
import com.angiangstay.module.zone.entity.Zone;
import com.angiangstay.module.zone.repository.ZoneRepository;
import java.math.*;
import java.time.*;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class DynamicPricingService {

    public static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    public static final BigDecimal HOST_SHARE_RATE = new BigDecimal("0.85");
    private static final BigDecimal FACTOR_NORMAL = new BigDecimal("1.00"),
        FACTOR_WEEKEND = new BigDecimal("1.20");
    private final PricingRuleRepository pricingRuleRepository;
    private final RoomRepository roomRepository;
    private final ExperienceRepository experienceRepository;
    private final VoucherRepository voucherRepository;
    private final ZoneRepository zoneRepository;

    public record ExperienceCalcResult(
        BigDecimal subtotal,
        BigDecimal partnerCost,
        BigDecimal platformMargin
    ) {}

    public record QuoteLine(Experience experience, int quantity, ExperienceCalcResult calc) {}

    public record Quote(
        List<NightPriceBreakdown> nights,
        BigDecimal roomRevenue,
        BigDecimal experienceRevenue,
        List<QuoteLine> lines,
        Voucher voucher,
        BigDecimal voucherDiscount
    ) {
        public BigDecimal total() {
            return roomRevenue.add(experienceRevenue).subtract(voucherDiscount);
        }
    }

    public static BigDecimal roundVnd(BigDecimal amount) {
        return amount == null ? BigDecimal.ZERO : amount.setScale(0, RoundingMode.HALF_UP);
    }

    public NightPriceBreakdown calculateNightPrice(LocalDate date, BigDecimal basePrice, Long zoneId) {
        boolean wknd = date.getDayOfWeek() == DayOfWeek.FRIDAY || date.getDayOfWeek() == DayOfWeek.SATURDAY;
        BigDecimal factor = wknd ? FACTOR_WEEKEND : FACTOR_NORMAL;
        String applied = wknd ? "Cuối tuần (Thứ 6 / Thứ 7)" : "Ngày thường";
        if (zoneId != null) for (PricingRule r : pricingRuleRepository.findApplicableRules(zoneId, date))
            if (r.getMultiplier().compareTo(factor) > 0) {
                factor = r.getMultiplier();
                applied = r.getRuleName();
            }
        return new NightPriceBreakdown(
            date,
            roundVnd(basePrice),
            factor.setScale(2, RoundingMode.HALF_UP),
            roundVnd(basePrice.multiply(factor)),
            applied
        );
    }

    public List<NightPriceBreakdown> calculateStayNights(
        LocalDate in,
        LocalDate out,
        BigDecimal basePrice,
        Long zoneId
    ) {
        if (in == null || out == null || !out.isAfter(in)) throw new BusinessException(
            "INVALID_DATE_RANGE",
            "Ngày trả phòng (checkOut) phải sau ngày nhận phòng (checkIn)"
        );
        List<NightPriceBreakdown> nights = new ArrayList<>();
        for (LocalDate d = in; d.isBefore(out); d = d.plusDays(1)) nights.add(
            calculateNightPrice(d, basePrice, zoneId)
        );
        return nights;
    }

    public ExperienceCalcResult calculateExperienceItem(
        BigDecimal unitPrice,
        int qty,
        BigDecimal marginRate
    ) {
        BigDecimal sub = roundVnd(unitPrice.multiply(BigDecimal.valueOf(qty))),
            cost = roundVnd(sub.multiply(BigDecimal.ONE.subtract(marginRate)));
        return new ExperienceCalcResult(sub, cost, sub.subtract(cost));
    }

    public BigDecimal calculateVoucherDiscount(
        Voucher v,
        BigDecimal roomRev,
        BigDecimal expRev,
        LocalDateTime nowVn
    ) {
        if (v == null) return BigDecimal.ZERO;
        if (nowVn.isBefore(v.getValidFrom())) throw new BusinessException(
            "VOUCHER_NOT_STARTED",
            "Mã khuyến mãi chưa đến thời gian áp dụng"
        );
        if (nowVn.isAfter(v.getValidTo())) throw new BusinessException(
            "VOUCHER_EXPIRED",
            "Mã khuyến mãi đã hết hạn"
        );
        if (v.getUsedCount() >= v.getUsageLimit()) throw new BusinessException(
            "VOUCHER_OUT_OF_QUOTA",
            "Mã khuyến mãi đã hết lượt sử dụng"
        );
        if (roomRev.add(expRev).compareTo(v.getMinOrder()) < 0) throw new BusinessException(
            "VOUCHER_MIN_ORDER_NOT_MET",
            "Tổng đơn tối thiểu để dùng mã " + v.getCode() + " là " + roundVnd(v.getMinOrder()) + " VNĐ"
        );
        BigDecimal maxCap = roomRev.subtract(roundVnd(roomRev.multiply(HOST_SHARE_RATE)));
        if (v.getDiscountType() == DiscountType.FIXED) {
            BigDecimal fixed = roundVnd(v.getDiscountValue());
            if (fixed.compareTo(maxCap) > 0) throw new BusinessException(
                "VOUCHER_EXCEEDS_PLATFORM_CAP",
                "Giá trị Voucher vượt quá giới hạn hoa hồng 15% tiền phòng (" + maxCap + " VNĐ)"
            );
            return fixed;
        }
        return roundVnd(
            roomRev.multiply(v.getDiscountValue()).divide(new BigDecimal("100"), 6, RoundingMode.HALF_UP)
        ).min(maxCap);
    }

    @Transactional(readOnly = true)
    public Quote quote(
        Room room,
        LocalDate in,
        LocalDate out,
        List<ExperienceItemRequest> items,
        String code,
        LocalDateTime nowVn
    ) {
        var nights = calculateStayNights(
            in,
            out,
            room.getRoomType().getBasePrice(),
            room.getRoomType().getHomestay().getZone().getId()
        );
        BigDecimal roomRev = nights
                .stream()
                .map(NightPriceBreakdown::nightPrice)
                .reduce(BigDecimal.ZERO, BigDecimal::add),
            expRev = BigDecimal.ZERO;
        List<QuoteLine> lines = new ArrayList<>();
        for (var it : items) {
            Experience exp = experienceRepository
                .findById(it.experienceId())
                .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() ->
                    new ResourceNotFoundException("Không tìm thấy trải nghiệm id=" + it.experienceId())
                );
            var calc = calculateExperienceItem(exp.getPrice(), it.quantity(), exp.getMarginRate());
            expRev = expRev.add(calc.subtotal());
            lines.add(new QuoteLine(exp, it.quantity(), calc));
        }
        Voucher v =
            code == null || code.isBlank()
                ? null
                : voucherRepository
                      .findByCodeIgnoreCase(code.trim())
                      .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy mã Voucher: " + code));
        return new Quote(
            nights,
            roomRev,
            expRev,
            lines,
            v,
            calculateVoucherDiscount(v, roomRev, expRev, nowVn)
        );
    }

    @Transactional(readOnly = true)
    public PricePreviewResponse previewPrice(PricePreviewRequest req) {
        Room room = roomRepository
            .findById(req.roomId())
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phòng id=" + req.roomId()));
        Quote q = quote(
            room,
            req.checkIn(),
            req.checkOut(),
            req.experiences(),
            req.voucherCode(),
            LocalDateTime.now(VN_ZONE)
        );
        return PricePreviewResponse.builder()
            .roomId(room.getId())
            .roomCode(room.getRoomCode())
            .roomTypeName(room.getRoomType().getName())
            .homestayName(room.getRoomType().getHomestay().getName())
            .checkIn(req.checkIn())
            .checkOut(req.checkOut())
            .nights(q.nights().size())
            .nightBreakdowns(q.nights())
            .roomRevenue(q.roomRevenue())
            .experienceRevenue(q.experienceRevenue())
            .voucherCode(q.voucher() != null ? q.voucher().getCode() : null)
            .voucherDiscount(q.voucherDiscount())
            .totalAmount(q.total())
            .build();
    }

    @Transactional(readOnly = true)
    public List<PricingRuleResponse> listPricingRules() {
        return pricingRuleRepository
            .findAll(Sort.by(Sort.Direction.DESC, "priority").and(Sort.by("startDate")))
            .stream()
            .map(PricingRuleResponse::from)
            .toList();
    }

    @Transactional
    public PricingRuleResponse createPricingRule(PricingRuleRequest r) {
        if (r.endDate().isBefore(r.startDate())) throw new BusinessException(
            "INVALID_DATE_RANGE",
            "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu"
        );
        Zone z =
            r.zoneId() == null
                ? null
                : zoneRepository
                      .findById(r.zoneId())
                      .orElseThrow(() ->
                          new ResourceNotFoundException("Không tìm thấy phân khu id=" + r.zoneId())
                      );
        return PricingRuleResponse.from(
            pricingRuleRepository.save(
                PricingRule.builder()
                    .zone(z)
                    .ruleName(r.ruleName().trim())
                    .priority(r.priority())
                    .startDate(r.startDate())
                    .endDate(r.endDate())
                    .multiplier(r.multiplier())
                    .build()
            )
        );
    }

    @Transactional
    public void deletePricingRule(Long id) {
        if (!pricingRuleRepository.existsById(id)) throw new ResourceNotFoundException(
            "Không tìm thấy quy tắc giá id=" + id
        );
        pricingRuleRepository.deleteById(id);
    }
}
