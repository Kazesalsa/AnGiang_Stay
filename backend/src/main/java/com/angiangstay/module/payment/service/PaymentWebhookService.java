package com.angiangstay.module.payment.service;

import com.angiangstay.common.config.PayOSConfig;
import com.angiangstay.common.enums.*;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.common.security.OwnershipChecker;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.booking.repository.BookingRepository;
import com.angiangstay.module.booking.websocket.CalendarRealtimePublisher;
import com.angiangstay.module.notification.service.SmtpEmailService;
import com.angiangstay.module.payment.dto.PaymentLinkResponse;
import com.angiangstay.module.payment.entity.Payment;
import com.angiangstay.module.payment.repository.PaymentRepository;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import com.angiangstay.module.securitylog.service.SecurityLogService;
import com.angiangstay.module.tracking.entity.TrackingEvent;
import com.angiangstay.module.tracking.repository.TrackingEventRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.payos.PayOS;
import vn.payos.type.PaymentData;
import vn.payos.type.PaymentLinkData;
import vn.payos.type.Webhook;
import vn.payos.type.WebhookData;
import vn.payos.util.SignatureUtils;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Dịch vụ Thanh toán PayOS VietQR THẬT 100% (không dùng sandbox giả lập):
 * - Gọi trực tiếp PayOS API v2 (https://api-merchant.payos.vn/v2/payment-requests)
 * - Đồng bộ expiredAt của mã QR khớp đúng 15 phút giữ chỗ (PENDING_HOLD)
 * - Xác thực Webhook IPN bằng PayOS Checksum Key (HMAC-SHA256)
 * - Hỗ trợ đối soát trực tiếp trạng thái từ server PayOS (syncPaymentStatus) khi redirect returnUrl
 * - Kiểm tra khớp số tiền tuyệt đối, Idempotency theo tx_id, ghi security_logs khi sai chữ ký/sai tiền
 * - Khi PAID -> CONFIRMED + ghi tracking booking_confirmed + phát WebSocket + gửi Email SMTP
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentWebhookService {

    private static final DateTimeFormatter VN_DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final PayOSConfig payOSConfig;
    private final ObjectMapper objectMapper;
    private final BookingRepository bookingRepository;
    private final PaymentRepository paymentRepository;
    private final TrackingEventRepository trackingEventRepository;
    private final OwnershipChecker ownershipChecker;
    private final SecurityLogService securityLogService;
    private final CalendarRealtimePublisher calendarPublisher;
    private final SmtpEmailService smtpEmailService;

    // =========================================================================
    // 1. TẠO LINK THANH TOÁN & MÃ VIETQR THẬT TRÊN PAYOS
    // =========================================================================

    @Transactional
    public PaymentLinkResponse createPaymentLink(
            CustomUserDetails currentUser,
            Long bookingId,
            HttpServletRequest httpRequest
    ) {
        if (!payOSConfig.isConfigured()) {
            throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "PAYOS_NOT_CONFIGURED",
                    "Chưa cấu hình đầy đủ PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY trong .env");
        }

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt phòng id=" + bookingId));
        ownershipChecker.assertCustomerOwnsBooking(currentUser, booking, httpRequest);

        LocalDateTime nowVn = LocalDateTime.now(DynamicPricingService.VN_ZONE);
        if (booking.getStatus() != BookingStatus.PENDING_HOLD) {
            throw new BusinessException("BOOKING_NOT_PAYABLE",
                    "Đơn hàng không ở trạng thái chờ thanh toán (hiện tại: " + booking.getStatus() + ")");
        }
        if (booking.getHoldExpiresAt().isBefore(nowVn)) {
            throw new BusinessException("BOOKING_HOLD_EXPIRED", "Đơn giữ chỗ 15 phút đã hết hạn thanh toán");
        }

        BigDecimal totalAmount = DynamicPricingService.roundVnd(booking.getTotalAmount());
        long orderCode = generateUniqueOrderCode(booking.getId());
        String txId = String.valueOf(orderCode);

        JsonNode dataNode = callPayOSCreatePaymentLink(booking, orderCode, totalAmount);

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
                .checkoutUrl(dataNode.path("checkoutUrl").asText(null))
                .qrCode(dataNode.path("qrCode").asText(null))
                .bin(dataNode.path("bin").asText(null))
                .accountNumber(dataNode.path("accountNumber").asText(null))
                .accountName(dataNode.path("accountName").asText(null))
                .amount(totalAmount)
                .status(payment.getStatus())
                .holdExpiresAt(booking.getHoldExpiresAt())
                .build();
    }

    // =========================================================================
    // 2. ĐỐI SOÁT TRỰC TIẾP TRẠNG THÁI TỪ SERVER PAYOS (KHI REDIRECT RETURN URL)
    // =========================================================================

    @Transactional
    public PaymentLinkResponse syncPaymentFromPayOS(
            CustomUserDetails currentUser,
            Long bookingId,
            HttpServletRequest httpRequest
    ) {
        PayOS payOS = payOSConfig.getClient();
        if (payOS == null) {
            throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "PAYOS_NOT_CONFIGURED",
                    "Chưa cấu hình khóa PayOS trên máy chủ");
        }

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt phòng id=" + bookingId));
        ownershipChecker.assertCanAccessBooking(currentUser, booking, httpRequest);

        Payment latestPayment = paymentRepository.findByBooking_Id(bookingId).stream()
                .max(Comparator.comparing(Payment::getId))
                .orElseThrow(() -> new ResourceNotFoundException("Đơn đặt phòng chưa có giao dịch PayOS"));

        if (latestPayment.getStatus() == PaymentStatus.PENDING) {
            try {
                long orderCode = Long.parseLong(latestPayment.getTxId());
                PaymentLinkData linkInfo = payOS.getPaymentLinkInformation(orderCode);
                if ("PAID".equalsIgnoreCase(linkInfo.getStatus())) {
                    BigDecimal paidAmount = BigDecimal.valueOf(linkInfo.getAmountPaid());
                    confirmPaymentTransaction(latestPayment.getTxId(), paidAmount, httpRequest);
                    latestPayment = paymentRepository.findById(latestPayment.getId()).orElse(latestPayment);
                } else if ("CANCELLED".equalsIgnoreCase(linkInfo.getStatus())
                        || "EXPIRED".equalsIgnoreCase(linkInfo.getStatus())) {
                    latestPayment.setStatus(PaymentStatus.FAILED);
                    paymentRepository.save(latestPayment);
                }
            } catch (BusinessException ex) {
                throw ex;
            } catch (Exception ex) {
                log.error("Lỗi đồng bộ trạng thái PayOS cho txId={}: {}", latestPayment.getTxId(), ex.getMessage(), ex);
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

    // =========================================================================
    // 3. WEBHOOK IPN CHÍNH THỨC TỪ PAYOS (POST /api/v1/webhooks/payos)
    // =========================================================================

    @Transactional
    public String processPayOSWebhook(JsonNode rawPayload, HttpServletRequest httpRequest) {
        // Hỗ trợ gói tin kiểm tra URL sống của PayOS Dashboard (orderCode = 123)
        long rawOrderCode = rawPayload.path("data").path("orderCode").asLong(0L);
        if (rawOrderCode == 123L) {
            log.info("Nhận gói tin ping xác nhận URL Webhook từ PayOS (orderCode=123)");
            return "PAYOS_WEBHOOK_PING_OK";
        }

        PayOS payOS = payOSConfig.getClient();
        if (payOS == null) {
            securityLogService.log(
                    SecurityEventType.WEBHOOK_SIGNATURE_ERROR,
                    null,
                    "GATEWAY",
                    httpRequest,
                    "Nhận PayOS Webhook khi hệ thống chưa cấu hình PAYOS_CHECKSUM_KEY"
            );
            throw new BusinessException(HttpStatus.INTERNAL_SERVER_ERROR, "PAYOS_NOT_CONFIGURED",
                    "Chưa cấu hình khóa xác thực PayOS trên máy chủ");
        }

        Webhook webhookBody;
        WebhookData verifiedData;
        try {
            webhookBody = objectMapper.convertValue(rawPayload, Webhook.class);
            verifiedData = payOS.verifyPaymentWebhookData(webhookBody);
        } catch (Exception ex) {
            securityLogService.log(
                    SecurityEventType.WEBHOOK_SIGNATURE_ERROR,
                    null,
                    "GATEWAY",
                    httpRequest,
                    "Chữ ký PayOS Webhook HMAC không hợp lệ: " + ex.getMessage()
            );
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_WEBHOOK_SIGNATURE",
                    "Xác thực chữ ký PayOS Webhook thất bại");
        }

        boolean isSuccess = "00".equals(verifiedData.getCode())
                || "00".equals(webhookBody.getCode())
                || Boolean.TRUE.equals(webhookBody.getSuccess())
                || "success".equalsIgnoreCase(verifiedData.getDesc());

        if (!isSuccess || verifiedData.getOrderCode() == null) {
            return "IGNORED_NON_SUCCESS";
        }

        String txId = String.valueOf(verifiedData.getOrderCode());
        BigDecimal paidAmount = verifiedData.getAmount() != null
                ? BigDecimal.valueOf(verifiedData.getAmount())
                : BigDecimal.ZERO;

        return confirmPaymentTransaction(txId, paidAmount, httpRequest);
    }

    // =========================================================================
    // 4. LÕI XÁC NHẬN THANH TOÁN (IDEMPOTENCY + KHỚP TIỀN + ESCROW + SMTP + WS)
    // =========================================================================

    private String confirmPaymentTransaction(String txId, BigDecimal paidAmount, HttpServletRequest httpRequest) {
        Payment payment = paymentRepository.findByTxId(txId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giao dịch txId=" + txId));

        // Idempotency: nếu giao dịch đã PAID trước đó thì bỏ qua an toàn, trả 200 OK
        if (payment.getStatus() == PaymentStatus.PAID) {
            log.info("PayOS Webhook Idempotent: giao dịch txId={} đã được xử lý PAID trước đó", txId);
            return "ALREADY_PROCESSED";
        }

        Booking booking = payment.getBooking();
        BigDecimal expectedAmount = DynamicPricingService.roundVnd(booking.getTotalAmount());
        BigDecimal actualAmount = DynamicPricingService.roundVnd(paidAmount);

        // Bắt buộc kiểm tra số tiền khớp tuyệt đối với giá Backend đã tính
        if (actualAmount.compareTo(expectedAmount) != 0) {
            securityLogService.log(
                    SecurityEventType.WEBHOOK_SIGNATURE_ERROR,
                    booking.getUser(),
                    "GATEWAY",
                    httpRequest,
                    "Sai lệch số tiền PayOS Webhook cho đơn " + booking.getBookingCode()
                            + ": nhận " + actualAmount + " VNĐ, kỳ vọng " + expectedAmount + " VNĐ"
            );
            throw new BusinessException(HttpStatus.BAD_REQUEST, "PAYMENT_AMOUNT_MISMATCH",
                    "Số tiền thanh toán không khớp với giá trị đơn hàng");
        }

        if (booking.getStatus() != BookingStatus.PENDING_HOLD) {
            securityLogService.log(
                    SecurityEventType.WEBHOOK_SIGNATURE_ERROR,
                    booking.getUser(),
                    "GATEWAY",
                    httpRequest,
                    "PayOS Webhook đến muộn khi đơn " + booking.getBookingCode() + " đang ở trạng thái " + booking.getStatus()
            );
            throw new BusinessException(HttpStatus.CONFLICT, "BOOKING_NOT_PENDING_HOLD",
                    "Đơn hàng đã hết hạn giữ chỗ hoặc đã bị hủy (" + booking.getStatus() + ")");
        }

        LocalDateTime nowVn = LocalDateTime.now(DynamicPricingService.VN_ZONE);
        payment.setStatus(PaymentStatus.PAID);
        payment.setHmacVerified(true);
        payment.setWebhookTimestamp(nowVn);
        payment.setPaidAt(nowVn);
        paymentRepository.save(payment);

        booking.setStatus(BookingStatus.CONFIRMED);
        bookingRepository.save(booking);

        // Ghi bước 5 phễu chuyển đổi (booking_confirmed) bảo toàn nguồn UTM từ start_checkout
        Optional<TrackingEvent> prevEvent = trackingEventRepository.findFirstByBooking_IdOrderByEventTimeDesc(booking.getId());
        trackingEventRepository.save(TrackingEvent.builder()
                .sessionId(prevEvent.map(TrackingEvent::getSessionId).orElse("sess-" + booking.getBookingCode()))
                .user(booking.getUser())
                .booking(booking)
                .eventName("booking_confirmed")
                .utmSource(prevEvent.map(TrackingEvent::getUtmSource).orElse(null))
                .utmCampaign(prevEvent.map(TrackingEvent::getUtmCampaign).orElse(null))
                .deviceType(prevEvent.map(TrackingEvent::getDeviceType).orElse(DeviceType.DESKTOP))
                .eventTime(nowVn)
                .isDemo(booking.getIsDemo())
                .build());

        // Cập nhật lịch phòng real-time qua WebSocket sang BOOKED
        calendarPublisher.publishCalendarUpdate(
                booking.getHomestay().getId(),
                booking.getRoom().getId(),
                booking.getCheckIn(),
                booking.getCheckOut(),
                "ROOM_CONFIRMED",
                null
        );

        // Gửi Email xác nhận đặt phòng qua SMTP (bất đồng bộ)
        NumberFormat vndFmt = NumberFormat.getNumberInstance(new Locale("vi", "VN"));
        Map<String, Object> emailVars = Map.of(
                "customerName", booking.getUser().getFullName(),
                "homestayName", booking.getHomestay().getName(),
                "bookingCode", booking.getBookingCode(),
                "roomName", booking.getRoom().getRoomType().getName() + " (" + booking.getRoom().getRoomCode() + ")",
                "checkIn", booking.getCheckIn().format(VN_DATE_FMT),
                "checkOut", booking.getCheckOut().format(VN_DATE_FMT),
                "totalAmount", vndFmt.format(expectedAmount) + " VNĐ"
        );
        smtpEmailService.sendTemplateEmail(
                booking,
                booking.getUser().getEmail(),
                "[AnGiangStay] Xác nhận đặt phòng thành công — " + booking.getBookingCode(),
                EmailType.E_CONTRACT,
                emailVars
        );

        log.info("Đã xác nhận thanh toán PayOS thật thành công đơn {} (txId={}, amount={})",
                booking.getBookingCode(), txId, expectedAmount);
        return "CONFIRMED";
    }

    private JsonNode callPayOSCreatePaymentLink(Booking booking, long orderCode, BigDecimal totalAmount) {
        try {
            // Mô tả tối đa 25 ký tự chuẩn PayOS (bookingCode dạng AG20260608-1234 chỉ 15 ký tự)
            String description = booking.getBookingCode();
            if (description.length() > 25) {
                description = description.substring(0, 25);
            }
            long expiredAtEpoch = booking.getHoldExpiresAt()
                    .atZone(DynamicPricingService.VN_ZONE)
                    .toEpochSecond();

            PaymentData paymentData = PaymentData.builder()
                    .orderCode(orderCode)
                    .amount(totalAmount.intValueExact())
                    .description(description)
                    .returnUrl(payOSConfig.getReturnUrl() + "?bookingCode=" + booking.getBookingCode())
                    .cancelUrl(payOSConfig.getCancelUrl() + "?bookingCode=" + booking.getBookingCode())
                    .buyerName(booking.getUser().getFullName())
                    .buyerEmail(booking.getUser().getEmail())
                    .buyerPhone(booking.getUser().getPhone())
                    .expiredAt(expiredAtEpoch)
                    .build();

            paymentData.setSignature(
                    SignatureUtils.createSignatureOfPaymentRequest(paymentData, payOSConfig.getChecksumKey())
            );
            String jsonBody = objectMapper.writeValueAsString(paymentData);

            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(payOSConfig.getApiBaseUrl() + "/v2/payment-requests"))
                    .header("x-client-id", payOSConfig.getClientId())
                    .header("x-api-key", payOSConfig.getApiKey())
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                    .build();

            HttpResponse<String> httpRes = HttpClient.newHttpClient()
                    .send(req, HttpResponse.BodyHandlers.ofString());
            JsonNode rootNode = objectMapper.readTree(httpRes.body());

            if (!"00".equals(rootNode.path("code").asText())) {
                throw new BusinessException(HttpStatus.BAD_GATEWAY, "PAYOS_ERROR",
                        "Lỗi từ cổng thanh toán PayOS: " + rootNode.path("desc").asText("Không xác định"));
            }
            return rootNode.path("data");
        } catch (BusinessException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Lỗi kết nối PayOS: {}", ex.getMessage(), ex);
            throw new BusinessException(HttpStatus.BAD_GATEWAY, "PAYOS_CONNECTION_ERROR",
                    "Không thể kết nối cổng thanh toán PayOS");
        }
    }

    private long generateUniqueOrderCode(Long bookingId) {
        long candidate = (System.currentTimeMillis() % 100_000_000_000L) * 100L + (bookingId % 100L);
        while (paymentRepository.existsByTxId(String.valueOf(candidate))) {
            candidate++;
        }
        return candidate;
    }
}
