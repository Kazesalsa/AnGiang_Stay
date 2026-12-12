package com.angiangstay.module.payout.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class HostPayoutSummaryResponse {

    private Long hostId;
    private long totalSettledBookings;
    private long completedStayCount;
    private long cancelledRetainedCount;
    private BigDecimal totalBaseRoomAmount;
    private BigDecimal totalHostAmount;
    private BigDecimal pendingHostAmount;
    private BigDecimal paidHostAmount;
    private BigDecimal totalPlatformCommission;
}
