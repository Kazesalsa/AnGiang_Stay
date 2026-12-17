package com.angiangstay.module.notification.scheduler;

import com.angiangstay.common.enums.EmailType;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.booking.entity.BookingExperience;
import com.angiangstay.module.booking.repository.BookingExperienceRepository;
import com.angiangstay.module.booking.repository.BookingRepository;
import com.angiangstay.module.experience.entity.Experience;
import com.angiangstay.module.experience.repository.ExperienceRepository;
import com.angiangstay.module.notification.repository.EmailLogRepository;
import com.angiangstay.module.notification.service.SmtpEmailService;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Cronjob tự động gửi Email Marketing & Chăm sóc khách hàng qua SMTP:
 * 1. CHECKIN_GUIDE: Gửi trước ngày nhận phòng 24 giờ cho các đơn CONFIRMED.
 * 2. TOUR_UPSELL: Gửi gợi ý trải nghiệm bản địa trong cùng phân khu khi khách đang lưu trú.
 * Chống gửi trùng bằng khóa duy nhất (booking_id, email_type) trong bảng email_logs.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class EmailAutomationScheduler {

    private static final DateTimeFormatter VN_DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final BookingRepository bookingRepository;
    private final BookingExperienceRepository bookingExperienceRepository;
    private final ExperienceRepository experienceRepository;
    private final EmailLogRepository emailLogRepository;
    private final SmtpEmailService smtpEmailService;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

    /**
     * Chạy mỗi giờ để gửi email hướng dẫn Check-in cho khách có ngày nhận phòng là ngày mai (T-1 ngày).
     */
    @Scheduled(cron = "0 0 * * * *", zone = "Asia/Ho_Chi_Minh")
    @Transactional(readOnly = true)
    public void sendCheckinGuideEmails() {
        LocalDate tomorrow = LocalDate.now(DynamicPricingService.VN_ZONE).plusDays(1);
        List<Booking> bookings = bookingRepository.findBookingsForCheckinGuide(tomorrow);
        int dispatched = 0;

        for (Booking booking : bookings) {
            if (emailLogRepository.existsByBooking_IdAndEmailType(booking.getId(), EmailType.CHECKIN_GUIDE)) {
                continue;
            }
            String hostPhone = booking.getHomestay().getHost().getPhone();
            smtpEmailService.sendTemplateEmail(
                    booking,
                    booking.getUser().getEmail(),
                    "[ThatSon Trails] Hướng dẫn Check-in ngày mai — Đơn " + booking.getBookingCode(),
                    EmailType.CHECKIN_GUIDE,
                    Map.of(
                            "customerName", booking.getUser().getFullName(),
                            "bookingCode", booking.getBookingCode(),
                            "homestayName", booking.getHomestay().getName(),
                            "homestayAddress", booking.getHomestay().getZone().getName() + ", An Giang",
                            "checkIn", booking.getCheckIn().format(VN_DATE_FMT),
                            "hostPhone", hostPhone != null && !hostPhone.isBlank() ? hostPhone : "Liên hệ trực tiếp trên ThatSon Trails"
                    )
            );
            dispatched++;
        }

        if (dispatched > 0) {
            log.info("EmailAutomationScheduler đã kích hoạt {} email CHECKIN_GUIDE cho ngày check-in {}", dispatched, tomorrow);
        }
    }

    /**
     * Chạy lúc 09:00 và 15:00 hằng ngày (UTC+7) để gợi ý tour trải nghiệm bản địa bổ sung cho khách đang lưu trú.
     */
    @Scheduled(cron = "0 0 9,15 * * *", zone = "Asia/Ho_Chi_Minh")
    @Transactional(readOnly = true)
    public void sendTourUpsellEmails() {
        LocalDate today = LocalDate.now(DynamicPricingService.VN_ZONE);
        List<Booking> stayingBookings = bookingRepository.findBookingsForTourUpsell(today);
        int dispatched = 0;

        for (Booking booking : stayingBookings) {
            if (emailLogRepository.existsByBooking_IdAndEmailType(booking.getId(), EmailType.TOUR_UPSELL)) {
                continue;
            }

            List<Experience> zoneExperiences = experienceRepository.findByZone_CodeAndIsActiveTrue(
                    booking.getHomestay().getZone().getCode()
            );
            if (zoneExperiences.isEmpty()) {
                continue;
            }

            Set<Long> bookedExpIds = bookingExperienceRepository.findByBooking_Id(booking.getId())
                    .stream()
                    .map(be -> be.getExperience().getId())
                    .collect(Collectors.toSet());

            Experience suggested = zoneExperiences.stream()
                    .filter(e -> !bookedExpIds.contains(e.getId()))
                    .findFirst()
                    .orElse(zoneExperiences.get(0));

            String desc = "Khám phá trải nghiệm đặc sắc tại " + booking.getHomestay().getZone().getName()
                    + " cùng đối tác " + suggested.getPartnerName()
                    + " (giá chỉ từ " + String.format("%,.0f", suggested.getPrice()) + " VNĐ/khách).";

            smtpEmailService.sendTemplateEmail(
                    booking,
                    booking.getUser().getEmail(),
                    "[ThatSon Trails] Gợi ý trải nghiệm bản địa gần " + booking.getHomestay().getName(),
                    EmailType.TOUR_UPSELL,
                    Map.of(
                            "customerName", booking.getUser().getFullName(),
                            "homestayName", booking.getHomestay().getName(),
                            "suggestedExperienceName", suggested.getName(),
                            "suggestedExperienceDesc", desc,
                            "exploreUrl", frontendUrl + "/experiences?zone=" + booking.getHomestay().getZone().getCode()
                    )
            );
            dispatched++;
        }

        if (dispatched > 0) {
            log.info("EmailAutomationScheduler đã kích hoạt {} email TOUR_UPSELL cho khách đang lưu trú ngày {}", dispatched, today);
        }
    }
}
