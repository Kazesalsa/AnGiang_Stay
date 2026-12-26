package com.angiangstay.module.payment.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.payment.service.PaymentWebhookService;
import com.angiangstay.module.payment.service.PaymentWebhookService.PaymentLinkResponse;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentWebhookService service;

    @PostMapping("/api/v1/payments/create/{id}")
    public ApiResponse<PaymentLinkResponse> createPaymentLink(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id
    ) {
        return ApiResponse.ok("Tạo mã thanh toán PayOS thành công", service.createPaymentLink(u, id));
    }

    @PostMapping("/api/v1/payments/sync/{id}")
    public ApiResponse<PaymentLinkResponse> syncPayment(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id
    ) {
        return ApiResponse.ok("Đã đồng bộ trạng thái từ PayOS", service.syncPaymentFromPayOS(u, id));
    }

    @PostMapping("/api/v1/webhooks/payos")
    public ApiResponse<String> payOSWebhook(@RequestBody JsonNode rawPayload, HttpServletRequest request) {
        String ip = request.getHeader("X-Real-IP");
        if (ip == null || ip.isBlank()) {
            String xff = request.getHeader("X-Forwarded-For");
            ip = xff != null && !xff.isBlank() ? xff.split(",")[0].trim() : request.getRemoteAddr();
        }
        return ApiResponse.ok("Webhook PayOS đã được xử lý", service.processPayOSWebhook(rawPayload, ip));
    }
}
