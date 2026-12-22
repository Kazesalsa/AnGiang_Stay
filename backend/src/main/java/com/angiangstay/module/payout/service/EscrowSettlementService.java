package com.angiangstay.module.payout.service;

import com.angiangstay.common.enums.PayoutStatus;
import com.angiangstay.common.enums.PayoutType;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.repository.UserRepository;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.payout.dto.PayoutResponse;
import com.angiangstay.module.payout.entity.Payout;
import com.angiangstay.module.payout.repository.PayoutRepository;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class EscrowSettlementService {

    public static final BigDecimal PLATFORM_COMMISSION_RATE = new BigDecimal("0.15");

    private final PayoutRepository payoutRepository;
    private final UserRepository userRepository;

    @Transactional
    public Payout settleCompletedStay(Booking booking) {
        return payoutRepository
            .findByBooking_Id(booking.getId())
            .orElseGet(() ->
                payoutRepository.save(
                    newPayout(
                        booking,
                        PayoutType.COMPLETED_STAY,
                        DynamicPricingService.roundVnd(booking.getRoomRevenue())
                    )
                )
            );
    }

    @Transactional
    public BigDecimal settleCancelledBooking(Booking booking, BigDecimal roomRefundRate) {
        BigDecimal netRoom = DynamicPricingService.roundVnd(
            booking.getRoomRevenue().subtract(booking.getVoucherDiscount())
        );
        BigDecimal roomRefund = DynamicPricingService.roundVnd(netRoom.multiply(roomRefundRate));
        payoutRepository
            .findByBooking_Id(booking.getId())
            .orElseGet(() ->
                payoutRepository.save(
                    newPayout(booking, PayoutType.CANCELLATION_RETAINED, netRoom.subtract(roomRefund))
                )
            );
        return roomRefund.add(DynamicPricingService.roundVnd(booking.getExperienceRevenue()));
    }

    /** 85% to host / 15% platform commission over the retained base room amount. */
    private static Payout newPayout(Booking booking, PayoutType type, BigDecimal baseRoomAmount) {
        BigDecimal hostAmount = DynamicPricingService.roundVnd(
            baseRoomAmount.multiply(DynamicPricingService.HOST_SHARE_RATE)
        );
        return Payout.builder()
            .booking(booking)
            .host(booking.getHomestay().getHost())
            .payoutType(type)
            .baseRoomAmount(baseRoomAmount)
            .commissionRate(PLATFORM_COMMISSION_RATE)
            .platformCommission(baseRoomAmount.subtract(hostAmount))
            .hostAmount(hostAmount)
            .status(PayoutStatus.PENDING)
            .build();
    }

    @Transactional
    public PayoutResponse releasePayout(Long payoutId, Long adminId) {
        Payout payout = payoutRepository
            .lockById(payoutId)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khoản đối soát id=" + payoutId));
        if (payout.getStatus() == PayoutStatus.PAID) {
            throw new BusinessException(
                "PAYOUT_ALREADY_PAID",
                "Khoản đối soát này đã được giải ngân trước đó"
            );
        }
        User admin = userRepository
            .findById(adminId)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản Admin"));

        payout.setStatus(PayoutStatus.PAID);
        payout.setReleasedBy(admin);
        payout.setReleasedAt(LocalDateTime.now(DynamicPricingService.VN_ZONE));
        return PayoutResponse.from(payoutRepository.save(payout));
    }

    @Transactional(readOnly = true)
    public PageResponse<PayoutResponse> listHostPayouts(Long hostId, Pageable pageable) {
        return PageResponse.from(payoutRepository.findByHost_Id(hostId, pageable).map(PayoutResponse::from));
    }

    @Transactional(readOnly = true)
    public PayoutResponse.Summary summarizeHostPayouts(Long hostId) {
        BigDecimal paid = BigDecimal.ZERO,
            pending = BigDecimal.ZERO;
        long paidCount = 0,
            pendingCount = 0;
        for (Object[] row : payoutRepository.summarizeByHost(hostId)) {
            BigDecimal amount = new BigDecimal(row[2].toString());
            if (row[0] == PayoutStatus.PAID) {
                paid = amount;
                paidCount = ((Number) row[1]).longValue();
            } else {
                pending = pending.add(amount);
                pendingCount += ((Number) row[1]).longValue();
            }
        }
        return new PayoutResponse.Summary(paid, pending, paidCount, pendingCount, paidCount + pendingCount);
    }

    @Transactional(readOnly = true)
    public PageResponse<PayoutResponse> listAdminPayouts(
        PayoutStatus status,
        String keyword,
        Pageable pageable
    ) {
        String kw =
            keyword != null && !keyword.isBlank()
                ? "%" +
                  keyword
                      .trim()
                      .substring(0, Math.min(keyword.trim().length(), 100))
                      .toLowerCase(java.util.Locale.ROOT) +
                  "%"
                : "%";
        return PageResponse.from(
            payoutRepository
                .searchAdminPayouts(
                    status != null ? java.util.List.of(status) : java.util.List.of(PayoutStatus.values()),
                    kw,
                    pageable
                )
                .map(PayoutResponse::from)
        );
    }
}
