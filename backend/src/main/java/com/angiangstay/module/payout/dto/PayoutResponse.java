package com.angiangstay.module.payout.dto;

import com.angiangstay.common.enums.PayoutStatus;
import com.angiangstay.common.enums.PayoutType;
import com.angiangstay.module.payout.entity.Payout;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PayoutResponse {

    private Long id;
    private Long bookingId;
    private String bookingCode;
    private Long hostId;
    private String hostName;
    private PayoutType payoutType;
    private BigDecimal baseRoomAmount;
    private BigDecimal commissionRate;
    private BigDecimal platformCommission;
    private BigDecimal hostAmount;
    private PayoutStatus status;
    private Long releasedById;
    private LocalDateTime releasedAt;

    public static PayoutResponse from(Payout payout) {
        return PayoutResponse.builder()
                .id(payout.getId())
                .bookingId(payout.getBooking().getId())
                .bookingCode(payout.getBooking().getBookingCode())
                .hostId(payout.getHost().getId())
                .hostName(payout.getHost().getFullName())
                .payoutType(payout.getPayoutType())
                .baseRoomAmount(payout.getBaseRoomAmount())
                .commissionRate(payout.getCommissionRate())
                .platformCommission(payout.getPlatformCommission())
                .hostAmount(payout.getHostAmount())
                .status(payout.getStatus())
                .releasedById(payout.getReleasedBy() != null ? payout.getReleasedBy().getId() : null)
                .releasedAt(payout.getReleasedAt())
                .build();
    }
}
