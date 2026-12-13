package com.angiangstay.module.marketing.dto;

import com.angiangstay.common.enums.DiscountType;
import com.angiangstay.module.marketing.entity.Voucher;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
public class VoucherResponse {

    private Long id;
    private String code;
    private DiscountType discountType;
    private BigDecimal discountValue;
    private BigDecimal minOrder;
    private Integer usageLimit;
    private Integer usedCount;
    private Integer remainingQuota;
    private LocalDateTime validFrom;
    private LocalDateTime validTo;
    private boolean active;

    public static VoucherResponse from(Voucher v, LocalDateTime nowVn) {
        int remaining = Math.max(0, v.getUsageLimit() - v.getUsedCount());
        boolean isActive = !nowVn.isBefore(v.getValidFrom())
                && !nowVn.isAfter(v.getValidTo())
                && remaining > 0;
        return VoucherResponse.builder()
                .id(v.getId())
                .code(v.getCode())
                .discountType(v.getDiscountType())
                .discountValue(v.getDiscountValue())
                .minOrder(v.getMinOrder())
                .usageLimit(v.getUsageLimit())
                .usedCount(v.getUsedCount())
                .remainingQuota(remaining)
                .validFrom(v.getValidFrom())
                .validTo(v.getValidTo())
                .active(isActive)
                .build();
    }
}
