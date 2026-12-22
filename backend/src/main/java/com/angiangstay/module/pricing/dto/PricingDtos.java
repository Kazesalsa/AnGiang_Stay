package com.angiangstay.module.pricing.dto;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.pricing.entity.PricingRule;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import lombok.Builder;

public final class PricingDtos {

    private PricingDtos() {}

    public record NightPriceBreakdown(
        LocalDate stayDate,
        BigDecimal basePrice,
        BigDecimal factor,
        BigDecimal nightPrice,
        String appliedRule
    ) {}

    public record ExperienceItemRequest(
        @NotNull(message = "Trải nghiệm không được để trống") Long experienceId,
        @NotNull(message = "Số lượng vé không được để trống")
        @Min(value = 1, message = "Số lượng vé phải >= 1")
        @Max(value = 50, message = "Số lượng vé tối đa là 50")
        Integer quantity
    ) {}

    public record PricePreviewRequest(
        @NotNull(message = "Phòng không được để trống") Long roomId,
        @NotNull(message = "Ngày nhận phòng không được để trống") LocalDate checkIn,
        @NotNull(message = "Ngày trả phòng không được để trống") LocalDate checkOut,
        @Valid
        @Size(max = 20, message = "Tối đa 20 trải nghiệm mỗi đơn")
        List<ExperienceItemRequest> experiences,
        @Size(max = 40, message = "Mã Voucher tối đa 40 ký tự") String voucherCode
    ) {
        public PricePreviewRequest {
            experiences = experiences == null ? List.of() : experiences;
        }
    }

    @Builder
    public record PricePreviewResponse(
        Long roomId,
        String roomCode,
        String roomTypeName,
        String homestayName,
        LocalDate checkIn,
        LocalDate checkOut,
        int nights,
        List<NightPriceBreakdown> nightBreakdowns,
        BigDecimal roomRevenue,
        BigDecimal experienceRevenue,
        String voucherCode,
        BigDecimal voucherDiscount,
        BigDecimal totalAmount
    ) {}

    public record PricingRuleRequest(
        Long zoneId,
        @NotBlank(message = "Tên quy tắc giá không được để trống")
        @Size(max = 100, message = "Tên quy tắc tối đa 100 ký tự")
        String ruleName,
        @NotNull(message = "Độ ưu tiên không được để trống")
        @Min(value = 1, message = "Độ ưu tiên từ 1 đến 5")
        @Max(value = 5, message = "Độ ưu tiên từ 1 đến 5")
        Integer priority,
        @NotNull(message = "Ngày bắt đầu không được để trống") LocalDate startDate,
        @NotNull(message = "Ngày kết thúc không được để trống") LocalDate endDate,
        @NotNull(message = "Hệ số giá không được để trống")
        @DecimalMin(value = "1.00", message = "Hệ số giá phải >= 1.00")
        @DecimalMax(value = "5.00", message = "Hệ số giá tối đa 5.00")
        BigDecimal multiplier
    ) {}

    public record PricingRuleResponse(
        Long id,
        Long zoneId,
        ZoneCode zoneCode,
        String ruleName,
        Integer priority,
        LocalDate startDate,
        LocalDate endDate,
        BigDecimal multiplier
    ) {
        public static PricingRuleResponse from(PricingRule r) {
            var z = r.getZone();
            return new PricingRuleResponse(
                r.getId(),
                z != null ? z.getId() : null,
                z != null ? z.getCode() : null,
                r.getRuleName(),
                r.getPriority(),
                r.getStartDate(),
                r.getEndDate(),
                r.getMultiplier()
            );
        }
    }
}
