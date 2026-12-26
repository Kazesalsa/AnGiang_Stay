package com.angiangstay.module.notification.service;

import com.angiangstay.common.enums.EmailType;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.booking.repository.*;
import com.angiangstay.module.experience.entity.Experience;
import com.angiangstay.module.experience.repository.ExperienceRepository;
import com.angiangstay.module.notification.entity.EmailLog;
import com.angiangstay.module.notification.repository.EmailLogRepository;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import jakarta.mail.internet.*;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.*;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.thymeleaf.context.Context;
import org.thymeleaf.spring6.SpringTemplateEngine;

@Slf4j
@Service
@RequiredArgsConstructor
public class SmtpEmailService {

    private static final DateTimeFormatter VN_DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private final JavaMailSender mailSender;
    private final SpringTemplateEngine templateEngine;
    private final EmailLogRepository emailLogRepository;
    private final BookingRepository bookingRepository;
    private final BookingExperienceRepository bookingExperienceRepository;
    private final ExperienceRepository experienceRepository;
    private final ObjectProvider<SmtpEmailService> self;

    @Value("${app.mail.from}")
    private String fromAddress;

    @Value("${app.mail.from-name:ThatSon Trails}")
    private String fromName;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

    @Async
    public void sendTemplateEmail(
        Booking b,
        String to,
        String subject,
        EmailType type,
        Map<String, Object> vars
    ) {
        if (b != null && emailLogRepository.existsByBooking_IdAndEmailType(b.getId(), type)) return;
        String status = "SENT";
        try {
            Context ctx = new Context();
            if (vars != null) ctx.setVariables(vars);
            MimeMessage msg = mailSender.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(
                msg,
                MimeMessageHelper.MULTIPART_MODE_MIXED_RELATED,
                StandardCharsets.UTF_8.name()
            );
            h.setFrom(new InternetAddress(fromAddress, fromName, StandardCharsets.UTF_8.name()));
            h.setTo(to);
            h.setSubject(subject);
            h.setText(templateEngine.process(template(type), ctx), true);
            mailSender.send(msg);
        } catch (Exception ex) {
            status = "FAILED";
            log.error("Lỗi gửi email SMTP [type={}] tới {}", type, to, ex);
        }
        if (b != null) emailLogRepository.save(
            EmailLog.builder().booking(b).recipientEmail(to).emailType(type).status(status).build()
        );
    }

    @Scheduled(cron = "0 0 * * * *", zone = "Asia/Ho_Chi_Minh")
    @Transactional(readOnly = true)
    public void sendCheckinGuideEmails() {
        for (Booking b : bookingRepository.findBookingsForCheckinGuide(
            LocalDate.now(DynamicPricingService.VN_ZONE).plusDays(1)
        )) {
            if (
                emailLogRepository.existsByBooking_IdAndEmailType(b.getId(), EmailType.CHECKIN_GUIDE)
            ) continue;
            String phone = b.getHomestay().getHost().getPhone();
            String address = b.getHomestay().getAddress();
            String homestayAddress =
                address != null && !address.isBlank()
                    ? address.trim()
                    : b.getHomestay().getZone().getName() + ", An Giang";
            self.getObject().sendTemplateEmail(
                b,
                b.getUser().getEmail(),
                "[ThatSon Trails] Hướng dẫn Check-in ngày mai — Đơn " + b.getBookingCode(),
                EmailType.CHECKIN_GUIDE,
                Map.of(
                    "customerName",
                    b.getUser().getFullName(),
                    "bookingCode",
                    b.getBookingCode(),
                    "homestayName",
                    b.getHomestay().getName(),
                    "homestayAddress",
                    homestayAddress,
                    "checkIn",
                    b.getCheckIn().format(VN_DATE_FMT),
                    "hostPhone",
                    phone != null && !phone.isBlank() ? phone : "Liên hệ trực tiếp trên ThatSon Trails"
                )
            );
        }
    }

    @Scheduled(cron = "0 0 9,15 * * *", zone = "Asia/Ho_Chi_Minh")
    @Transactional(readOnly = true)
    public void sendTourUpsellEmails() {
        for (Booking b : bookingRepository.findBookingsForTourUpsell(
            LocalDate.now(DynamicPricingService.VN_ZONE)
        )) {
            if (emailLogRepository.existsByBooking_IdAndEmailType(b.getId(), EmailType.TOUR_UPSELL)) continue;
            List<Experience> exps = experienceRepository.findByZone_CodeAndIsActiveTrue(
                b.getHomestay().getZone().getCode()
            );
            if (exps.isEmpty()) continue;
            Set<Long> booked = bookingExperienceRepository
                .findByBooking_Id(b.getId())
                .stream()
                .map(be -> be.getExperience().getId())
                .collect(Collectors.toSet());
            Experience s = exps
                .stream()
                .filter(e -> !booked.contains(e.getId()))
                .findFirst()
                .orElse(exps.get(0));
            String desc =
                "Khám phá trải nghiệm đặc sắc tại " +
                b.getHomestay().getZone().getName() +
                " cùng đối tác " +
                s.getPartnerName() +
                " (giá chỉ từ " +
                String.format("%,.0f", s.getPrice()) +
                " VNĐ/khách).";
            self.getObject().sendTemplateEmail(
                b,
                b.getUser().getEmail(),
                "[ThatSon Trails] Gợi ý trải nghiệm bản địa gần " + b.getHomestay().getName(),
                EmailType.TOUR_UPSELL,
                Map.of(
                    "customerName",
                    b.getUser().getFullName(),
                    "homestayName",
                    b.getHomestay().getName(),
                    "suggestedExperienceName",
                    s.getName(),
                    "suggestedExperienceDesc",
                    desc,
                    "exploreUrl",
                    frontendUrl + "/experiences?zoneCode=" + b.getHomestay().getZone().getCode()
                )
            );
        }
    }

    private static String template(EmailType t) {
        return switch (t) {
            case E_CONTRACT -> "email/booking-confirmation";
            case CHECKIN_GUIDE -> "email/checkin-guide";
            case TOUR_UPSELL -> "email/tour-upsell";
            case REVIEW_REQUEST -> "email/review-request";
        };
    }
}
