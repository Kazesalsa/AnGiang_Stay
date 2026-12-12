package com.angiangstay.module.payment.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.payment.dto.PaymentLinkResponse;
import com.angiangstay.module.payment.service.PaymentWebhookService;
import com.fasterxml.jackson.databind.JsonNode;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Payments - PayOS Real VietQR", description = "Tạo link thanh toán / mã VietQR PayOS thật, đồng bộ trạng thái & Webhook IPN PayOS")
@RestController
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentWebhookService paymentWebhookService;

    @Operation(summary = "Tạo link thanh toán & mã VietQR PayOS thật cho đơn PENDING_HOLD (khớp hạn 15 phút)")
    @PostMapping("/api/v1/payments/create/{bookingId}")
    public ResponseEntity<ApiResponse<PaymentLinkResponse>> createPaymentLink(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Tạo mã thanh toán PayOS thành công",
                paymentWebhookService.createPaymentLink(currentUser, bookingId, httpRequest)));
    }

    @Operation(summary = "Tra cứu & đồng bộ trạng thái thanh toán trực tiếp từ server PayOS (dùng sau khi redirect returnUrl)")
    @PostMapping("/api/v1/payments/sync/{bookingId}")
    public ResponseEntity<ApiResponse<PaymentLinkResponse>> syncPayment(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Đã đồng bộ trạng thái từ PayOS",
                paymentWebhookService.syncPaymentFromPayOS(currentUser, bookingId, httpRequest)));
    }

    @Operation(summary = "Webhook IPN chính thức nhận từ PayOS (xác thực chữ ký HMAC PayOS)")
    @PostMapping("/api/v1/webhooks/payos")
    public ResponseEntity<ApiResponse<String>> payOSWebhook(
            @RequestBody JsonNode rawPayload,
            HttpServletRequest httpRequest
    ) {
        String result = paymentWebhookService.processPayOSWebhook(rawPayload, httpRequest);
        return ResponseEntity.ok(ApiResponse.ok("Webhook PayOS đã được xử lý", result));
    }
}
