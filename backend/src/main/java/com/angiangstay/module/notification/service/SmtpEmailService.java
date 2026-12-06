package com.angiangstay.module.notification.service;

import com.angiangstay.common.enums.EmailType;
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
import java.util.Map;

/**
 * Dịch vụ gửi Email HTML qua SMTP (Gmail SMTP / AWS SES SMTP / bất kỳ SMTP server chuẩn STARTTLS).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SmtpEmailService {

    private final JavaMailSender mailSender;
    private final SpringTemplateEngine templateEngine;

    @Value("${app.mail.from}")
    private String fromAddress;

    @Value("${app.mail.from-name:AnGiangStay}")
    private String fromName;

    /**
     * Gửi email bất đồng bộ theo loại EmailType (BOOKING_CONFIRMATION, CHECKIN_GUIDE, TOUR_UPSELL).
     */
    @Async
    public void sendTemplateEmail(String to, String subject, EmailType emailType, Map<String, Object> variables) {
        String templatePath = resolveTemplate(emailType);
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
            // TODO: Lưu kết quả SENT vào bảng email_logs sau khi khởi tạo DB schema
        } catch (Exception ex) {
            log.error("Lỗi gửi email SMTP [type={}] tới {}: {}", emailType, to, ex.getMessage(), ex);
            // TODO: Lưu kết quả FAILED + error_message vào bảng email_logs
        }
    }

    private String resolveTemplate(EmailType emailType) {
        return switch (emailType) {
            case BOOKING_CONFIRMATION -> "email/booking-confirmation";
            case CHECKIN_GUIDE -> "email/checkin-guide";
            case TOUR_UPSELL -> "email/tour-upsell";
        };
    }
}
