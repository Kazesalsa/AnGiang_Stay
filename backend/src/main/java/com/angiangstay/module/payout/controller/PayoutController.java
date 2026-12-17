package com.angiangstay.module.payout.controller;

import com.angiangstay.common.enums.PayoutStatus;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.payout.dto.PayoutResponse;
import com.angiangstay.module.payout.service.EscrowSettlementService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class PayoutController {

    private final EscrowSettlementService escrowSettlementService;

    @GetMapping("/api/v1/host/payouts")
    public ResponseEntity<ApiResponse<PageResponse<PayoutResponse>>> listHostPayouts(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 100), Sort.by(Sort.Direction.DESC, "id"));
        return ResponseEntity.ok(ApiResponse.ok(escrowSettlementService.listHostPayouts(currentUser.getId(), pageable)));
    }

    @GetMapping("/api/v1/admin/payouts")
    public ResponseEntity<ApiResponse<PageResponse<PayoutResponse>>> listAdminPayouts(
            @RequestParam(required = false) PayoutStatus status,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) Integer limit
    ) {
        int pageSize = Math.max(1, Math.min(limit != null ? limit : size, 100));
        Pageable pageable = PageRequest.of(Math.max(0, page), pageSize, Sort.by(Sort.Direction.DESC, "id"));
        return ResponseEntity.ok(ApiResponse.ok(escrowSettlementService.listAdminPayouts(status, q, pageable)));
    }

    @PatchMapping("/api/v1/admin/payouts/{payoutId}/release")
    public ResponseEntity<ApiResponse<PayoutResponse>> releasePayout(
            @PathVariable Long payoutId,
            @AuthenticationPrincipal CustomUserDetails admin
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Đã xác nhận giải ngân 85% cho Host",
                escrowSettlementService.releasePayout(payoutId, admin.getId())));
    }
}
