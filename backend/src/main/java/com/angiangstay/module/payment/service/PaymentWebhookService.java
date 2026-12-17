package com.angiangstay.module.payment.service;

import com.angiangstay.common.config.PayOSConfig;
import com.angiangstay.common.enums.BookingStatus;
import com.angiangstay.common.enums.EmailType;
import com.angiangstay.common.enums.PaymentStatus;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.common.security.OwnershipChecker;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.booking.repository.BookingRepository;
import com.angiangstay.module.notification.service.SmtpEmailService;
import com.angiangstay.module.payment.dto.PaymentLinkResponse;
import com.angiangstay.module.payment.entity.Payment;
import com.angiangstay.module.payment.repository.PaymentRepository;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.payos.PayOS;
import vn.payos.type.CheckoutResponseData;
import vn.payos.type.PaymentData;
import vn.payos.type.PaymentLinkData;
import vn.payos.type.Webhook;
import vn.payos.type.WebhookData;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.Locale;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentWebhookService {

    private static final DateTimeFormatter VN_DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final PayOSConfig payOSConfig;
    private final ObjectMapper objectMapper;
    private final BookingRepository bookingRepository;
    private final PaymentRepository paymentRepository;
    private final OwnershipChecker ownershipChecker;
    private final SmtpEmailService smtpEmailService;

    @Transactional
    public PaymentLinkResponse createPaymentLink(CustomUserDetails currentUser, Long bookingId) {
        PayOS payOS = requirePayOSClient();

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt phòng id=" + bookingId));
        ownershipChecker.assertCustomerOwnsBooking(currentUser, booking);

        LocalDateTime nowVn = LocalDateTime.now(DynamicPricingService.VN_ZONE);
        if (booking.getStatus() != BookingStatus.PENDING_HOLD) {
            throw new BusinessException("BOOKING_NOT_PAYABLE", "Đơn hàng không ở trạng thái chờ thanh toán");
        }
        if (booking.getHoldExpiresAt().isBefore(nowVn)) {
            throw new BusinessException("BOOKING_HOLD_EXPIRED", "Đơn giữ chỗ 15 phút đã hết hạn thanh toán");
        }

        BigDecimal totalAmount = DynamicPricingService.roundVnd(booking.getTotalAmount());
        long orderCode = generateUniqueOrderCode(booking.getId());
        String txId = String.valueOf(orderCode);

        CheckoutResponseData checkoutData = createPayOSLinkViaSdk(payOS, booking, orderCode, totalAmount);

        Payment payment = paymentRepository.save(Payment.builder()
                .booking(booking)
                .txId(txId)
                .amount(totalAmount)
                .paymentMethod("PAYOS_VIETQR")
                .status(PaymentStatus.PENDING)
                .hmacVerified(false)
                .build());

        return PaymentLinkResponse.builder()
                .paymentId(payment.getId())
                .bookingId(booking.getId())
                .bookingCode(booking.getBookingCode())
                .txId(txId)
                .orderCode(orderCode)
                .paymentMethod(payment.getPaymentMethod())
                .checkoutUrl(checkoutData.getCheckoutUrl())
                .qrCode(checkoutData.getQrCode())
                .bin(checkoutData.getBin())
                .accountNumber(checkoutData.getAccountNumber())
                .accountName(checkoutData.getAccountName())
                .amount(totalAmount)
                .status(payment.getStatus())
                .holdExpiresAt(booking.getHoldExpiresAt())
                .build();
    }

    @Transactional
    public PaymentLinkResponse syncPaymentFromPayOS(CustomUserDetails currentUser, Long bookingId) {
        PayOS payOS = requirePayOSClient();

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt phòng id=" + bookingId));
        ownershipChecker.assertCanAccessBooking(currentUser, booking);

        Payment latestPayment = paymentRepository.findByBooking_Id(bookingId).stream()
                .max(Comparator.comparing(Payment::getId))
                .orElseThrow(() -> new ResourceNotFoundException("Đơn đặt phòng chưa có giao dịch PayOS"));

        if (latestPayment.getStatus() == PaymentStatus.PENDING) {
            try {
                PaymentLinkData linkInfo = payOS.getPaymentLinkInformation(Long.parseLong(latestPayment.getTxId()));
                if ("PAID".equalsIgnoreCase(linkInfo.getStatus())) {
                    confirmPaymentTransaction(latestPayment.getTxId(), BigDecimal.valueOf(linkInfo.getAmountPaid()));
                    latestPayment = paymentRepository.findById(latestPayment.getId()).orElse(latestPayment);
                } else if ("CANCELLED".equalsIgnoreCase(linkInfo.getStatus())
                        || "EXPIRED".equalsIgnoreCase(linkInfo.getStatus())) {
                    latestPayment.setStatus(PaymentStatus.FAILED);
                    paymentRepository.save(latestPayment);
                }
            } catch (BusinessException ex) {
                throw ex;
            } catch (Exception ex) {
                throw new BusinessException(HttpStatus.BAD_GATEWAY, "PAYOS_SYNC_ERROR",
                        "Không thể tra cứu trạng thái giao dịch từ PayOS");
            }
        }

        return PaymentLinkResponse.builder()
                .paymentId(latestPayment.getId())
                .bookingId(booking.getId())
                .bookingCode(booking.getBookingCode())
                .txId(latestPayment.getTxId())
                .paymentMethod(latestPayment.getPaymentMethod())
                .amount(latestPayment.getAmount())
                .status(latestPayment.getStatus())
                .holdExpiresAt(booking.getHoldExpiresAt())
                .paidAt(latestPayment.getPaidAt())
                .build();
    }

    @Transactional
    public String processPayOSWebhook(JsonNode rawPayload) {
        if (rawPayload.path("data").path("orderCode").asLong(0L) == 123L) {
            return "PAYOS_WEBHOOK_PING_OK";
        }

        PayOS payOS = requirePayOSClient();
        Webhook webhookBody;
        WebhookData verifiedData;
        try {
            webhookBody = objectMapper.convertValue(rawPayload, Webhook.class);
            verifiedData = payOS.verifyPaymentWebhookData(webhookBody);
        } catch (Exception ex) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_WEBHOOK_SIGNATURE",
                    "Xác thực chữ ký PayOS Webhook thất bại");
        }

        boolean isSuccess = "00".equals(verifiedData.getCode())
                || "00".equals(webhookBody.getCode())
                || Boolean.TRUE.equals(webhookBody.getSuccess());

        if (!isSuccess || verifiedData.getOrderCode() == null) {
            return "IGNORED_NON_SUCCESS";
        }

        BigDecimal paidAmount = verifiedData.getAmount() != null
                ? BigDecimal.valueOf(verifiedData.getAmount())
                : BigDecimal.ZERO;
        return confirmPaymentTransaction(String.valueOf(verifiedData.getOrderCode()), paidAmount);
    }

    private String confirmPaymentTransaction(String txId, BigDecimal paidAmount) {
        Payment payment = paymentRepository.findByTxId(txId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giao dịch txId=" + txId));

        if (payment.getStatus() == PaymentStatus.PAID) {
            return "ALREADY_PROCESSED";
        }

        Booking booking = payment.getBooking();
        BigDecimal expectedAmount = DynamicPricingService.roundVnd(booking.getTotalAmount());
        BigDecimal actualAmount = DynamicPricingService.roundVnd(paidAmount);

        if (actualAmount.compareTo(expectedAmount) != 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "PAYMENT_AMOUNT_MISMATCH",
                    "Số tiền thanh toán không khớp với giá trị đơn hàng");
        }
        if (booking.getStatus() != BookingStatus.PENDING_HOLD) {
            throw new BusinessException(HttpStatus.CONFLICT, "BOOKING_NOT_PENDING_HOLD",
                    "Đơn hàng đã hết hạn giữ chỗ hoặc đã bị hủy");
        }

        LocalDateTime nowVn = LocalDateTime.now(DynamicPricingService.VN_ZONE);
        payment.setStatus(PaymentStatus.PAID);
        payment.setHmacVerified(true);
        payment.setWebhookTimestamp(nowVn);
        payment.setPaidAt(nowVn);
        paymentRepository.save(payment);

        booking.setStatus(BookingStatus.CONFIRMED);
        bookingRepository.save(booking);

        NumberFormat vndFmt = NumberFormat.getNumberInstance(Locale.forLanguageTag("vi-VN"));
        smtpEmailService.sendTemplateEmail(
                booking,
                booking.getUser().getEmail(),
                "[ThatSon Trails] Xác nhận đặt phòng thành công — " + booking.getBookingCode(),
                EmailType.E_CONTRACT,
                Map.of(
                        "customerName", booking.getUser().getFullName(),
                        "homestayName", booking.getHomestay().getName(),
                        "bookingCode", booking.getBookingCode(),
                        "roomName", booking.getRoom().getRoomType().getName() + " (" + booking.getRoom().getRoomCode() + ")",
                        "checkIn", booking.getCheckIn().format(VN_DATE_FMT),
                        "checkOut", booking.getCheckOut().format(VN_DATE_FMT),
                        "totalAmount", vndFmt.format(expectedAmount) + " VNĐ"
                )
        );
        return "CONFIRMED";
    }

    private CheckoutResponseData createPayOSLinkViaSdk(PayOS payOS, Booking booking, long orderCode, BigDecimal totalAmount) {
        try {
            String description = booking.getBookingCode().length() > 25
                    ? booking.getBookingCode().substring(0, 25)
                    : booking.getBookingCode();
            long expiredAtEpoch = booking.getHoldExpiresAt().atZone(DynamicPricingService.VN_ZONE).toEpochSecond();

            String queryJoinReturn = payOSConfig.getReturnUrl().contains("?") ? "&" : "?";
            String queryJoinCancel = payOSConfig.getCancelUrl().contains("?") ? "&" : "?";
            String queryParams = "bookingId=" + booking.getId() + "&bookingCode=" + booking.getBookingCode();

            PaymentData paymentData = PaymentData.builder()
                    .orderCode(orderCode)
                    .amount(totalAmount.intValueExact())
                    .description(description)
                    .returnUrl(payOSConfig.getReturnUrl() + queryJoinReturn + queryParams)
                    .cancelUrl(payOSConfig.getCancelUrl() + queryJoinCancel + queryParams)
                    .buyerName(booking.getUser().getFullName())
                    .buyerEmail(booking.getUser().getEmail())
                    .buyerPhone(booking.getUser().getPhone())
                    .expiredAt(expiredAtEpoch)
                    .build();

            return payOS.createPaymentLink(paymentData);
        } catch (Exception ex) {
            log.error("Lỗi tạo link thanh toán PayOS: {}", ex.getMessage(), ex);
            throw new BusinessException(HttpStatus.BAD_GATEWAY, "PAYOS_ERROR",
                    "Không thể tạo link thanh toán PayOS: " + ex.getMessage());
        }
    }

    private PayOS requirePayOSClient() {
        PayOS payOS = payOSConfig.getClient();
        if (payOS == null) {
            throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "PAYOS_NOT_CONFIGURED",
                    "Chưa cấu hình đầy đủ khóa PayOS trong .env");
        }
        return payOS;
    }

    private long generateUniqueOrderCode(Long bookingId) {
        long candidate = (System.currentTimeMillis() % 100_000_000_000L) * 100L + (bookingId % 100L);
        while (paymentRepository.existsByTxId(String.valueOf(candidate))) {
            candidate++;
        }
        return candidate;
    }
}
