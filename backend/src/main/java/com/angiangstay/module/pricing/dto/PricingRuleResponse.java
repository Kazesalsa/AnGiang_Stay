package com.angiangstay.module.pricing.dto;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.pricing.entity.PricingRule;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PricingRuleResponse {

    private Long id;
    private Long zoneId;
    private ZoneCode zoneCode;
    private String ruleName;
    private Integer priority;
    private LocalDate startDate;
    private LocalDate endDate;
    private BigDecimal multiplier;

    public static PricingRuleResponse from(PricingRule rule) {
        return PricingRuleResponse.builder()
                .id(rule.getId())
                .zoneId(rule.getZone() != null ? rule.getZone().getId() : null)
                .zoneCode(rule.getZone() != null ? rule.getZone().getCode() : null)
                .ruleName(rule.getRuleName())
                .priority(rule.getPriority())
                .startDate(rule.getStartDate())
                .endDate(rule.getEndDate())
                .multiplier(rule.getMultiplier())
                .build();
    }
}
