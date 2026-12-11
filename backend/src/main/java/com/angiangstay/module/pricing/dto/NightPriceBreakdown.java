package com.angiangstay.module.pricing.dto;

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
public class NightPriceBreakdown {

    private LocalDate stayDate;
    private BigDecimal basePrice;
    private BigDecimal factor;
    private BigDecimal nightPrice;
    private String appliedRule;
}
