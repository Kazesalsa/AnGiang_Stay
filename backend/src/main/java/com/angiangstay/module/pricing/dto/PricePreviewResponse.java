package com.angiangstay.module.pricing.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PricePreviewResponse {

    private Long roomId;
    private String roomCode;
    private String roomTypeName;
    private String homestayName;
    private LocalDate checkIn;
    private LocalDate checkOut;
    private int nights;
    private List<NightPriceBreakdown> nightBreakdowns;
    private BigDecimal roomRevenue;
    private BigDecimal experienceRevenue;
    private String voucherCode;
    private BigDecimal voucherDiscount;
    private BigDecimal totalAmount;
}
