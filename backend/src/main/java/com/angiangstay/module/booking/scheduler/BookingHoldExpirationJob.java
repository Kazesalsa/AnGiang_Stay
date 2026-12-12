package com.angiangstay.module.booking.scheduler;

import com.angiangstay.common.enums.BookingStatus;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.booking.repository.BookingRepository;
import com.angiangstay.module.booking.service.BookingHoldService;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Cronjob chạy mỗi 1 phút quét các đơn PENDING_HOLD quá hold_expires_at (15 phút)
 * để chuyển sang EXPIRED, nhả lịch phòng, nhả lượt Voucher và broadcast WebSocket.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class BookingHoldExpirationJob {

    private final BookingRepository bookingRepository;
    private final BookingHoldService bookingHoldService;

    @Scheduled(fixedRate = 60_000)
    public void releaseExpiredHolds() {
        LocalDateTime nowVn = LocalDateTime.now(DynamicPricingService.VN_ZONE);
        List<Booking> expiredList = bookingRepository.findByStatusAndHoldExpiresAtBefore(BookingStatus.PENDING_HOLD, nowVn);
        if (expiredList.isEmpty()) {
            return;
        }
        int released = 0;
        for (Booking b : expiredList) {
            try {
                if (bookingHoldService.expireSingleHold(b.getId())) {
                    released++;
                }
            } catch (Exception ex) {
                log.error("Lỗi khi nhả giữ chỗ bookingId={}: {}", b.getId(), ex.getMessage());
            }
        }
        if (released > 0) {
            log.info("Cronjob 1 phút đã giải phóng {} đơn giữ chỗ quá hạn 15 phút", released);
        }
    }
}
