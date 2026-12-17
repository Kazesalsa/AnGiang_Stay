package com.angiangstay.module.notification.service;

import com.angiangstay.common.enums.EmailType;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.notification.entity.EmailLog;
import com.angiangstay.module.notification.repository.EmailLogRepository;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.thymeleaf.context.Context;
import org.thymeleaf.spring6.SpringTemplateEngine;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Map;

/**
 * Dịch vụ gửi Email HTML qua SMTP (chuẩn STARTTLS port 587) và tự động ghi nhật ký vào email_logs.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SmtpEmailService {

    private final JavaMailSender mailSender;
    private final SpringTemplateEngine templateEngine;
    private final EmailLogRepository emailLogRepository;

    @Value("${app.mail.from}")
    private String fromAddress;

    @Value("${app.mail.from-name:ThatSon Trails}")
    private String fromName;

    /**
     * Gửi email bất đồng bộ theo loại EmailType (E_CONTRACT, CHECKIN_GUIDE, TOUR_UPSELL, REVIEW_REQUEST).
     */
    @Async
    public void sendTemplateEmail(Booking booking, String to, String subject, EmailType emailType, Map<String, Object> variables) {
        if (booking != null && emailLogRepository.existsByBooking_IdAndEmailType(booking.getId(), emailType)) {
            log.debug("Bỏ qua gửi trùng email [type={}] cho bookingId={}", emailType, booking.getId());
            return;
        }

        String templatePath = resolveTemplate(emailType);
        String status = "SENT";
        try {
            Context context = new Context();
            if (variables != null) {
                context.setVariables(variables);
            }
            String htmlBody = templateEngine.process(templatePath, context);

            MimeMessage mimeMessage = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(
                    mimeMessage,
                    MimeMessageHelper.MULTIPART_MODE_MIXED_RELATED,
                    StandardCharsets.UTF_8.name()
            );

            helper.setFrom(new InternetAddress(fromAddress, fromName, StandardCharsets.UTF_8.name()));
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(htmlBody, true);

            mailSender.send(mimeMessage);
            log.info("Đã gửi email SMTP [type={}] tới {}", emailType, to);
        } catch (Exception ex) {
            status = "FAILED";
            log.error("Lỗi gửi email SMTP [type={}] tới {}: {}", emailType, to, ex.getMessage(), ex);
        }

        if (booking != null) {
            emailLogRepository.save(EmailLog.builder()
                    .booking(booking)
                    .recipientEmail(to)
                    .emailType(emailType)
                    .status(status)
                    .sentAt(LocalDateTime.now())
                    .build());
        }
    }

    private String resolveTemplate(EmailType emailType) {
        return switch (emailType) {
            case E_CONTRACT -> "email/booking-confirmation";
            case CHECKIN_GUIDE -> "email/checkin-guide";
            case TOUR_UPSELL -> "email/tour-upsell";
            case REVIEW_REQUEST -> "email/review-request";
        };
    }
}
