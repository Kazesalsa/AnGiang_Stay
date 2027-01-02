package com.angiangstay.module.payment.service;

import com.angiangstay.common.enums.*;
import com.angiangstay.common.exception.*;
import com.angiangstay.common.security.*;
import com.angiangstay.module.analytics.service.AnalyticsService;
import com.angiangstay.module.analytics.service.SecurityLogService;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.booking.repository.BookingRepository;
import com.angiangstay.module.contract.service.ContractService;
import com.angiangstay.module.notification.service.SmtpEmailService;
import com.angiangstay.module.payment.entity.Payment;
import com.angiangstay.module.payment.repository.PaymentRepository;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.databind.*;
import jakarta.annotation.PostConstruct;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import lombok.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.payos.PayOS;
import vn.payos.type.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentWebhookService {

    private static final DateTimeFormatter VN_DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private final ObjectMapper objectMapper;
    private final BookingRepository bookingRepository;
    private final PaymentRepository paymentRepository;
    private final OwnershipChecker ownershipChecker;
    private final SmtpEmailService smtpEmailService;
    private final ContractService contractService;
    private final AnalyticsService analyticsService;
    private final SecurityLogService securityLogService;
    private final Environment env;

    @Value("${app.payos.client-id:}")
    private String clientId;

    @Value("${app.payos.api-key:}")
    private String apiKey;

    @Value("${app.payos.checksum-key:}")
    private String checksumKey;

    @Value("${app.payos.return-url:http://localhost:3000/payment/success}")
    private String returnUrl;

    @Value("${app.payos.cancel-url:http://localhost:3000/payment/cancel}")
    private String cancelUrl;

    private PayOS payOSClient;

    @Builder
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PaymentLinkResponse(
        Long paymentId,
        Long bookingId,
        String bookingCode,
        String txId,
        Long orderCode,
        String paymentMethod,
        String checkoutUrl,
        String qrCode,
        String bin,
        String accountNumber,
        String accountName,
        BigDecimal amount,
        PaymentStatus status,
        LocalDateTime holdExpiresAt,
        LocalDateTime paidAt
    ) {}

    @PostConstruct
    void init() {
        if (
            !clientId.isBlank() &&
            !apiKey.isBlank() &&
            !checksumKey.isBlank() &&
            !clientId.startsWith("your-")
        ) payOSClient = new PayOS(clientId, apiKey, checksumKey);
    }

    @Transactional
    public PaymentLinkResponse createPaymentLink(CustomUserDetails u, Long bookingId) {
        return createPaymentLink(u, bookingId, "127.0.0.1");
    }

    @Transactional
    public PaymentLinkResponse createPaymentLink(CustomUserDetails u, Long bookingId, String clientIp) {
        String safeIp = ClientIpResolver.sanitizeOrDefault(clientIp);
        PayOS payOS = requirePayOS();
        Booking b = findBooking(bookingId);
        ownershipChecker.assertCustomerOwnsBooking(u, b);
        if (b.getStatus() != BookingStatus.PENDING_HOLD) throw new BusinessException(
            "BOOKING_NOT_PAYABLE",
            "Đơn hàng không ở trạng thái chờ thanh toán"
        );
        if (
            b.getHoldExpiresAt().isBefore(LocalDateTime.now(DynamicPricingService.VN_ZONE))
        ) throw new BusinessException("BOOKING_HOLD_EXPIRED", "Đơn giữ chỗ 15 phút đã hết hạn thanh toán");
        BigDecimal total = DynamicPricingService.roundVnd(b.getTotalAmount());
        List<Payment> existingPayments = paymentRepository
            .findByBooking_Id(bookingId)
            .stream()
            .sorted(Comparator.comparing(Payment::getId).reversed())
            .toList();
        for (Payment existing : existingPayments) {
            if (existing.getStatus() == PaymentStatus.PAID) {
                return toPaymentLinkResponse(existing, b, null);
            }
            if (existing.getStatus() == PaymentStatus.PENDING) {
                try {
                    PaymentLinkData info = payOS.getPaymentLinkInformation(Long.parseLong(existing.getTxId()));
                    if ("PAID".equalsIgnoreCase(info.getStatus())) {
                        confirmPayment(
                            existing.getTxId(),
                            BigDecimal.valueOf(info.getAmountPaid()),
                            false,
                            safeIp
                        );
                        Payment confirmed = paymentRepository.findById(existing.getId()).orElse(existing);
                        return toPaymentLinkResponse(confirmed, b, null);
                    }
                    if (
                        "CANCELLED".equalsIgnoreCase(info.getStatus()) ||
                        "EXPIRED".equalsIgnoreCase(info.getStatus())
                    ) {
                        existing.setStatus(PaymentStatus.FAILED);
                        paymentRepository.save(existing);
                    }
                } catch (BusinessException ex) {
                    throw ex;
                } catch (Exception ex) {
                    log.warn(
                        "Không tra cứu được giao dịch PayOS cũ txId={} khi tạo link mới",
                        existing.getTxId(),
                        ex
                    );
                }
            }
        }
        long orderCode = nextOrderCode(b.getId());
        CheckoutResponseData d = createPayOSLink(payOS, b, orderCode, total);
        Payment p = paymentRepository.save(
            Payment.builder().booking(b).txId(String.valueOf(orderCode)).amount(total).build()
        );
        return toPaymentLinkResponse(p, b, d);
    }

    @Transactional
    public PaymentLinkResponse syncPaymentFromPayOS(CustomUserDetails u, Long bookingId) {
        return syncPaymentFromPayOS(u, bookingId, "127.0.0.1");
    }

    @Transactional
    public PaymentLinkResponse syncPaymentFromPayOS(
        CustomUserDetails u,
        Long bookingId,
        String clientIp
    ) {
        String safeIp = ClientIpResolver.sanitizeOrDefault(clientIp);
        PayOS payOS = requirePayOS();
        Booking b = findBooking(bookingId);
        ownershipChecker.assertCanAccessBooking(u, b);
        List<Payment> payments = paymentRepository
            .findByBooking_Id(bookingId)
            .stream()
            .sorted(Comparator.comparing(Payment::getId).reversed())
            .toList();
        if (payments.isEmpty()) throw new ResourceNotFoundException(
            "Đơn đặt phòng chưa có giao dịch PayOS"
        );
        for (Payment p : payments) {
            if (p.getStatus() == PaymentStatus.PAID) {
                return toPaymentLinkResponse(p, b, null);
            }
        }
        List<Payment> pendingPayments = payments
            .stream()
            .filter(p -> p.getStatus() == PaymentStatus.PENDING)
            .toList();
        Exception lastError = null;
        boolean checkedAny = false;
        for (Payment pending : pendingPayments) {
            try {
                PaymentLinkData info = payOS.getPaymentLinkInformation(Long.parseLong(pending.getTxId()));
                checkedAny = true;
                if ("PAID".equalsIgnoreCase(info.getStatus())) {
                    confirmPayment(
                        pending.getTxId(),
                        BigDecimal.valueOf(info.getAmountPaid()),
                        false,
                        safeIp
                    );
                    Payment confirmed = paymentRepository.findById(pending.getId()).orElse(pending);
                    return toPaymentLinkResponse(confirmed, b, null);
                }
                if (
                    "CANCELLED".equalsIgnoreCase(info.getStatus()) ||
                    "EXPIRED".equalsIgnoreCase(info.getStatus())
                ) {
                    pending.setStatus(PaymentStatus.FAILED);
                    paymentRepository.save(pending);
                }
            } catch (BusinessException ex) {
                throw ex;
            } catch (Exception ex) {
                lastError = ex;
                log.error(
                    "Lỗi tra cứu trạng thái PayOS bookingId={} txId={}",
                    bookingId,
                    pending.getTxId(),
                    ex
                );
            }
        }
        if (!pendingPayments.isEmpty() && !checkedAny && lastError != null) {
            throw new BusinessException(
                HttpStatus.BAD_GATEWAY,
                "PAYOS_SYNC_ERROR",
                "Không thể tra cứu trạng thái giao dịch từ PayOS"
            );
        }
        return toPaymentLinkResponse(payments.get(0), b, null);
    }

    @Transactional
    public String processPayOSWebhook(JsonNode rawPayload, String clientIp) {
        if (
            !env.acceptsProfiles(Profiles.of("prod")) &&
            rawPayload.path("data").path("orderCode").asLong(0L) == 123L
        ) return "PAYOS_WEBHOOK_PING_OK";
        PayOS payOS = requirePayOS();
        Webhook body;
        WebhookData verified;
        try {
            body = objectMapper.convertValue(rawPayload, Webhook.class);
            verified = payOS.verifyPaymentWebhookData(body);
        } catch (Exception ex) {
            securityLogService.recordEvent(
                "WEBHOOK_SIGNATURE_ERROR",
                null,
                null,
                clientIp,
                "/api/v1/webhooks/payos",
                "Xác thực chữ ký PayOS Webhook thất bại (orderCode=" +
                    rawPayload.path("data").path("orderCode").asText("unknown") +
                    ")"
            );
            throw new BusinessException(
                HttpStatus.BAD_REQUEST,
                "INVALID_WEBHOOK_SIGNATURE",
                "Xác thực chữ ký PayOS Webhook thất bại"
            );
        }
        boolean ok =
            "00".equals(verified.getCode()) ||
            "00".equals(body.getCode()) ||
            Boolean.TRUE.equals(body.getSuccess());
        if (!ok || verified.getOrderCode() == null) return "IGNORED_NON_SUCCESS";
        if (verified.getOrderCode() == 123L && !paymentRepository.existsByTxId("123")) {
            return "PAYOS_WEBHOOK_PING_OK";
        }
        return confirmPayment(
            String.valueOf(verified.getOrderCode()),
            verified.getAmount() != null ? BigDecimal.valueOf(verified.getAmount()) : BigDecimal.ZERO,
            true,
            clientIp
        );
    }

    private String confirmPayment(String txId, BigDecimal paidAmount, boolean fromWebhook, String clientIp) {
        Payment p = paymentRepository
            .findByTxIdForUpdate(txId)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giao dịch txId=" + txId));
        if (p.getStatus() == PaymentStatus.PAID) return "ALREADY_PROCESSED";
        Booking b = p.getBooking();
        BigDecimal expected = DynamicPricingService.roundVnd(b.getTotalAmount());
        if (DynamicPricingService.roundVnd(paidAmount).compareTo(expected) != 0) {
            securityLogService.recordEvent(
                "WEBHOOK_SIGNATURE_ERROR",
                b.getUser().getId(),
                b.getUser().getRole().name(),
                clientIp,
                "/api/v1/webhooks/payos",
                "Sai lệch số tiền thanh toán cho đơn " +
                    b.getBookingCode() +
                    " (nhận=" +
                    paidAmount +
                    ", kỳ vọng=" +
                    expected +
                    ")"
            );
            throw new BusinessException(
                HttpStatus.BAD_REQUEST,
                "PAYMENT_AMOUNT_MISMATCH",
                "Số tiền thanh toán không khớp với giá trị đơn hàng"
            );
        }
        if (b.getStatus() != BookingStatus.PENDING_HOLD) throw new BusinessException(
            HttpStatus.CONFLICT,
            "BOOKING_NOT_PENDING_HOLD",
            "Đơn hàng đã hết hạn giữ chỗ hoặc đã bị hủy"
        );
        LocalDateTime now = LocalDateTime.now(DynamicPricingService.VN_ZONE);
        if (b.getHoldExpiresAt() != null && b.getHoldExpiresAt().isBefore(now)) {
            if (b.getHoldExpiresAt().plusSeconds(60).isBefore(now)) {
                throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "BOOKING_HOLD_EXPIRED",
                    "Thời gian giữ phòng 15 phút đã hết hạn"
                );
            }
            log.warn(
                "Chấp nhận xác nhận PayOS ({}) trong grace period 60s cho đơn {}",
                fromWebhook ? "webhook" : "sync",
                b.getBookingCode()
            );
        }
        p.setStatus(PaymentStatus.PAID);
        p.setHmacVerified(true);
        p.setWebhookTimestamp(now);
        p.setPaidAt(now);
        paymentRepository.save(p);
        b.setStatus(BookingStatus.CONFIRMED);
        bookingRepository.save(b);
        contractService.issueContractForBooking(b);
        analyticsService.recordServerBookingConfirmed(b);
        smtpEmailService.sendTemplateEmail(
            b,
            b.getUser().getEmail(),
            "[ThatSon Trails] Xác nhận đặt phòng thành công — " + b.getBookingCode(),
            EmailType.E_CONTRACT,
            Map.of(
                "customerName",
                b.getUser().getFullName(),
                "homestayName",
                b.getHomestay().getName(),
                "bookingCode",
                b.getBookingCode(),
                "roomName",
                b.getRoom().getRoomType().getName() + " (" + b.getRoom().getRoomCode() + ")",
                "checkIn",
                b.getCheckIn().format(VN_DATE_FMT),
                "checkOut",
                b.getCheckOut().format(VN_DATE_FMT),
                "totalAmount",
                NumberFormat.getNumberInstance(Locale.forLanguageTag("vi-VN")).format(expected) + " VNĐ"
            )
        );
        return "CONFIRMED";
    }

    private CheckoutResponseData createPayOSLink(PayOS payOS, Booking b, long orderCode, BigDecimal total) {
        try {
            String code = b.getBookingCode(),
                q = "bookingId=" + b.getId() + "&bookingCode=" + code;
            return payOS.createPaymentLink(
                PaymentData.builder()
                    .orderCode(orderCode)
                    .amount(total.intValueExact())
                    .description(code.length() > 25 ? code.substring(0, 25) : code)
                    .returnUrl(returnUrl + (returnUrl.contains("?") ? "&" : "?") + q)
                    .cancelUrl(cancelUrl + (cancelUrl.contains("?") ? "&" : "?") + q)
                    .buyerName(b.getUser().getFullName())
                    .buyerEmail(b.getUser().getEmail())
                    .buyerPhone(b.getUser().getPhone())
                    .expiredAt(b.getHoldExpiresAt().atZone(DynamicPricingService.VN_ZONE).toEpochSecond())
                    .build()
            );
        } catch (Exception ex) {
            log.error("Lỗi tạo link thanh toán PayOS bookingId={}", b.getId(), ex);
            throw new BusinessException(
                HttpStatus.BAD_GATEWAY,
                "PAYOS_ERROR",
                "Không thể tạo link thanh toán PayOS"
            );
        }
    }

    private PaymentLinkResponse toPaymentLinkResponse(Payment p, Booking b, CheckoutResponseData d) {
        Long orderCode = null;
        try {
            orderCode = Long.parseLong(p.getTxId());
        } catch (NumberFormatException ignored) {
            /* legacy txId */
        }
        PaymentLinkResponse.PaymentLinkResponseBuilder builder = PaymentLinkResponse.builder()
            .paymentId(p.getId())
            .bookingId(b.getId())
            .bookingCode(b.getBookingCode())
            .txId(p.getTxId())
            .orderCode(orderCode)
            .paymentMethod(p.getPaymentMethod())
            .amount(p.getAmount())
            .status(p.getStatus())
            .holdExpiresAt(b.getHoldExpiresAt())
            .paidAt(p.getPaidAt());
        if (d != null) {
            builder
                .checkoutUrl(d.getCheckoutUrl())
                .qrCode(d.getQrCode())
                .bin(d.getBin())
                .accountNumber(d.getAccountNumber())
                .accountName(d.getAccountName());
        }
        return builder.build();
    }

    private PayOS requirePayOS() {
        if (payOSClient == null) throw new BusinessException(
            HttpStatus.SERVICE_UNAVAILABLE,
            "PAYOS_NOT_CONFIGURED",
            "Cổng thanh toán PayOS hiện chưa sẵn sàng"
        );
        return payOSClient;
    }

    private Booking findBooking(Long id) {
        return bookingRepository
            .findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt phòng id=" + id));
    }

    private long nextOrderCode(Long id) {
        long c = (System.currentTimeMillis() % 100_000_000_000L) * 100L + (id % 100L);
        while (paymentRepository.existsByTxId(String.valueOf(c))) c++;
        return c;
    }
}
