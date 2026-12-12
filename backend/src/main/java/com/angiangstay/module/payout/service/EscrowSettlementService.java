package com.angiangstay.module.payout.service;

import com.angiangstay.common.enums.PayoutStatus;
import com.angiangstay.common.enums.PayoutType;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.repository.UserRepository;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.payout.dto.HostPayoutSummaryResponse;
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
import java.util.List;

/**
 * Dịch vụ Đối soát Escrow 85/15 khớp 100% (0 VNĐ sai lệch) với docs/kpi-dictionary.md:
 * - COMPLETED_STAY: chia 85/15 trên room_revenue gốc (Voucher do Sàn chịu).
 * - CANCELLATION_RETAINED: tách bạch Phòng vs Trải nghiệm; chia 85/15 chỉ trên phần tiền phòng giữ lại.
 * - Sai số làm tròn ±1đ luôn đẩy về phần Sàn (platform_commission = base_room_amount - host_amount).
 */
@Service
@RequiredArgsConstructor
public class EscrowSettlementService {

    public static final BigDecimal HOST_SHARE_RATE = new BigDecimal("0.85");
    public static final BigDecimal PLATFORM_COMMISSION_RATE = new BigDecimal("0.15");
    public static final BigDecimal DEFAULT_EXPERIENCE_REFUND_RATE = new BigDecimal("1.00");

    private final PayoutRepository payoutRepository;
    private final UserRepository userRepository;

    @Transactional
    public Payout settleCompletedStay(Booking booking) {
        return payoutRepository.findByBooking_Id(booking.getId()).orElseGet(() -> {
            BigDecimal baseRoomAmount = DynamicPricingService.roundVnd(booking.getRoomRevenue());
            BigDecimal hostAmount = DynamicPricingService.roundVnd(baseRoomAmount.multiply(HOST_SHARE_RATE));
            BigDecimal platformCommission = baseRoomAmount.subtract(hostAmount);

            Payout payout = Payout.builder()
                    .booking(booking)
                    .host(booking.getHomestay().getHost())
                    .payoutType(PayoutType.COMPLETED_STAY)
                    .baseRoomAmount(baseRoomAmount)
                    .commissionRate(PLATFORM_COMMISSION_RATE)
                    .platformCommission(platformCommission)
                    .hostAmount(hostAmount)
                    .status(PayoutStatus.PENDING)
                    .build();
            return payoutRepository.save(payout);
        });
    }

    @Transactional
    public CancellationSettlementResult settleCancelledBooking(
            Booking booking,
            BigDecimal roomRefundRate,
            BigDecimal experienceRefundRate
    ) {
        BigDecimal expRate = experienceRefundRate != null ? experienceRefundRate : DEFAULT_EXPERIENCE_REFUND_RATE;

        // 1. Phần Phòng (net_room = room_revenue - voucher_discount)
        BigDecimal netRoom = DynamicPricingService.roundVnd(
                booking.getRoomRevenue().subtract(booking.getVoucherDiscount())
        );
        BigDecimal roomRefundAmount = DynamicPricingService.roundVnd(netRoom.multiply(roomRefundRate));
        BigDecimal baseRoomAmount = netRoom.subtract(roomRefundAmount);

        BigDecimal hostAmount = DynamicPricingService.roundVnd(baseRoomAmount.multiply(HOST_SHARE_RATE));
        BigDecimal platformCommission = baseRoomAmount.subtract(hostAmount);

        // 2. Phần Trải nghiệm (mặc định hoàn 100% khi hủy phòng; Host không hưởng tiền tour)
        BigDecimal experienceRevenue = DynamicPricingService.roundVnd(booking.getExperienceRevenue());
        BigDecimal experienceRefundAmount = DynamicPricingService.roundVnd(experienceRevenue.multiply(expRate));
        BigDecimal totalRefundAmount = roomRefundAmount.add(experienceRefundAmount);

        Payout payout = payoutRepository.findByBooking_Id(booking.getId()).orElseGet(() ->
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

        return new CancellationSettlementResult(
                payout,
                roomRefundAmount,
                experienceRefundAmount,
                totalRefundAmount,
                baseRoomAmount,
                hostAmount,
                platformCommission
        );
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
    public HostPayoutSummaryResponse getHostSummary(Long hostId) {
        List<Payout> payouts = payoutRepository.findByHost_Id(hostId);
        long completedCount = payouts.stream().filter(p -> p.getPayoutType() == PayoutType.COMPLETED_STAY).count();
        long cancelledCount = payouts.stream().filter(p -> p.getPayoutType() == PayoutType.CANCELLATION_RETAINED).count();

        BigDecimal totalBase = payouts.stream().map(Payout::getBaseRoomAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalHost = payouts.stream().map(Payout::getHostAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal pendingHost = payouts.stream()
                .filter(p -> p.getStatus() == PayoutStatus.PENDING)
                .map(Payout::getHostAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal paidHost = payouts.stream()
                .filter(p -> p.getStatus() == PayoutStatus.PAID)
                .map(Payout::getHostAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalCommission = payouts.stream()
                .map(Payout::getPlatformCommission)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return HostPayoutSummaryResponse.builder()
                .hostId(hostId)
                .totalSettledBookings(payouts.size())
                .completedStayCount(completedCount)
                .cancelledRetainedCount(cancelledCount)
                .totalBaseRoomAmount(totalBase)
                .totalHostAmount(totalHost)
                .pendingHostAmount(pendingHost)
                .paidHostAmount(paidHost)
                .totalPlatformCommission(totalCommission)
                .build();
    }

    @Transactional(readOnly = true)
    public PageResponse<PayoutResponse> listAdminPayouts(PayoutStatus status, Pageable pageable) {
        Page<Payout> page = status != null
                ? payoutRepository.findByStatus(status, pageable)
                : payoutRepository.findAll(pageable);
        return PageResponse.from(page.map(PayoutResponse::from));
    }

    public record CancellationSettlementResult(
            Payout payout,
            BigDecimal roomRefundAmount,
            BigDecimal experienceRefundAmount,
            BigDecimal totalRefundAmount,
            BigDecimal baseRoomAmount,
            BigDecimal hostAmount,
            BigDecimal platformCommission
    ) {}
}
