package com.angiangstay.module.payment.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.payment.dto.PaymentLinkResponse;
import com.angiangstay.module.payment.service.PaymentWebhookService;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentWebhookService paymentWebhookService;

    @PostMapping("/api/v1/payments/create/{bookingId}")
    public ResponseEntity<ApiResponse<PaymentLinkResponse>> createPaymentLink(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Tạo mã thanh toán PayOS thành công",
                paymentWebhookService.createPaymentLink(currentUser, bookingId)));
    }

    @PostMapping("/api/v1/payments/sync/{bookingId}")
    public ResponseEntity<ApiResponse<PaymentLinkResponse>> syncPayment(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Đã đồng bộ trạng thái từ PayOS",
                paymentWebhookService.syncPaymentFromPayOS(currentUser, bookingId)));
    }

    @PostMapping("/api/v1/webhooks/payos")
    public ResponseEntity<ApiResponse<String>> payOSWebhook(@RequestBody JsonNode rawPayload) {
        return ResponseEntity.ok(ApiResponse.ok("Webhook PayOS đã được xử lý",
                paymentWebhookService.processPayOSWebhook(rawPayload)));
    }
}
