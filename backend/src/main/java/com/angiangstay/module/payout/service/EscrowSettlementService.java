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
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class EscrowSettlementService {

    public static final BigDecimal PLATFORM_COMMISSION_RATE = new BigDecimal("0.15");

    private final PayoutRepository payoutRepository;
    private final UserRepository userRepository;

    @Transactional
    public Payout settleCompletedStay(Booking booking) {
        return payoutRepository.findByBooking_Id(booking.getId()).orElseGet(() -> {
            BigDecimal baseRoomAmount = DynamicPricingService.roundVnd(booking.getRoomRevenue());
            BigDecimal hostAmount = DynamicPricingService.roundVnd(baseRoomAmount.multiply(DynamicPricingService.HOST_SHARE_RATE));
            BigDecimal platformCommission = baseRoomAmount.subtract(hostAmount);

            return payoutRepository.save(Payout.builder()
                    .booking(booking)
                    .host(booking.getHomestay().getHost())
                    .payoutType(PayoutType.COMPLETED_STAY)
                    .baseRoomAmount(baseRoomAmount)
                    .commissionRate(PLATFORM_COMMISSION_RATE)
                    .platformCommission(platformCommission)
                    .hostAmount(hostAmount)
                    .status(PayoutStatus.PENDING)
                    .build());
        });
    }

    @Transactional
    public BigDecimal settleCancelledBooking(Booking booking, BigDecimal roomRefundRate) {
        BigDecimal netRoom = DynamicPricingService.roundVnd(
                booking.getRoomRevenue().subtract(booking.getVoucherDiscount())
        );
        BigDecimal roomRefundAmount = DynamicPricingService.roundVnd(netRoom.multiply(roomRefundRate));
        BigDecimal baseRoomAmount = netRoom.subtract(roomRefundAmount);

        BigDecimal hostAmount = DynamicPricingService.roundVnd(baseRoomAmount.multiply(DynamicPricingService.HOST_SHARE_RATE));
        BigDecimal platformCommission = baseRoomAmount.subtract(hostAmount);
        BigDecimal experienceRefundAmount = DynamicPricingService.roundVnd(booking.getExperienceRevenue());

        payoutRepository.findByBooking_Id(booking.getId()).orElseGet(() ->
                payoutRepository.save(Payout.builder()
                        .booking(booking)
                        .host(booking.getHomestay().getHost())
                        .payoutType(PayoutType.CANCELLATION_RETAINED)
                        .baseRoomAmount(baseRoomAmount)
                        .commissionRate(PLATFORM_COMMISSION_RATE)
                        .platformCommission(platformCommission)
                        .hostAmount(hostAmount)
                        .status(PayoutStatus.PENDING)
                        .build())
        );

        return roomRefundAmount.add(experienceRefundAmount);
    }

    @Transactional
    public PayoutResponse releasePayout(Long payoutId, Long adminId) {
        Payout payout = payoutRepository.findById(payoutId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khoản đối soát id=" + payoutId));
        if (payout.getStatus() == PayoutStatus.PAID) {
            throw new BusinessException("PAYOUT_ALREADY_PAID", "Khoản đối soát này đã được giải ngân trước đó");
        }
        User admin = userRepository.findById(adminId)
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
    public PageResponse<PayoutResponse> listAdminPayouts(PayoutStatus status, String keyword, Pageable pageable) {
        java.util.List<PayoutStatus> statuses = status != null
                ? java.util.List.of(status)
                : java.util.List.of(PayoutStatus.values());
        String kwPattern = (keyword != null && !keyword.isBlank())
                ? "%" + keyword.trim().toLowerCase(java.util.Locale.ROOT) + "%"
                : "%";
        Page<Payout> page = payoutRepository.searchAdminPayouts(statuses, kwPattern, pageable);
        return PageResponse.from(page.map(PayoutResponse::from));
    }
}
