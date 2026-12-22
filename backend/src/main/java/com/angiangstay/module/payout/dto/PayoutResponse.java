package com.angiangstay.module.payout.dto;

import com.angiangstay.common.enums.PayoutStatus;
import com.angiangstay.common.enums.PayoutType;
import com.angiangstay.module.payout.entity.Payout;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PayoutResponse(
    Long id,
    Long bookingId,
    String bookingCode,
    String homestayName,
    Long hostId,
    String hostName,
    PayoutType payoutType,
    BigDecimal baseRoomAmount,
    BigDecimal commissionRate,
    BigDecimal platformCommission,
    BigDecimal hostAmount,
    PayoutStatus status,
    Long releasedById,
    LocalDateTime releasedAt
) {
    public static PayoutResponse from(Payout p) {
        return new PayoutResponse(
            p.getId(),
            p.getBooking().getId(),
            p.getBooking().getBookingCode(),
            p.getBooking().getHomestay().getName(),
            p.getHost().getId(),
            p.getHost().getFullName(),
            p.getPayoutType(),
            p.getBaseRoomAmount(),
            p.getCommissionRate(),
            p.getPlatformCommission(),
            p.getHostAmount(),
            p.getStatus(),
            p.getReleasedBy() != null ? p.getReleasedBy().getId() : null,
            p.getReleasedAt()
        );
    }

    /** DB-aggregated totals over ALL payouts of one host (hostAmount sums). */
    public record Summary(
        BigDecimal paidTotal,
        BigDecimal pendingTotal,
        long paidCount,
        long pendingCount,
        long totalCount
    ) {}
}
