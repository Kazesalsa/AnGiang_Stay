package com.angiangstay.module.payout.controller;

import com.angiangstay.common.enums.PayoutStatus;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.payout.dto.PayoutResponse;
import com.angiangstay.module.payout.service.EscrowSettlementService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class PayoutController {

    private final EscrowSettlementService escrow;

    private static PageRequest newestFirst(int page, int size, Integer limit) {
        return PageRequest.of(
            Math.max(0, page),
            Math.max(1, Math.min(limit != null ? limit : size, 100)),
            Sort.by(Sort.Direction.DESC, "id")
        );
    }

    /** Only the authenticated host's own payouts, newest first. */
    @GetMapping("/api/v1/host/payouts")
    public ApiResponse<PageResponse<PayoutResponse>> hostPayouts(
        @AuthenticationPrincipal CustomUserDetails user,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return ApiResponse.ok(escrow.listHostPayouts(user.getId(), newestFirst(page, size, null)));
    }

    @GetMapping("/api/v1/host/payouts/summary")
    public ApiResponse<PayoutResponse.Summary> hostPayoutSummary(
        @AuthenticationPrincipal CustomUserDetails user
    ) {
        return ApiResponse.ok(escrow.summarizeHostPayouts(user.getId()));
    }

    @GetMapping("/api/v1/admin/payouts")
    public ApiResponse<PageResponse<PayoutResponse>> adminPayouts(
        @RequestParam(required = false) PayoutStatus status,
        @RequestParam(required = false) String q,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(required = false) Integer limit
    ) {
        return ApiResponse.ok(escrow.listAdminPayouts(status, q, newestFirst(page, size, limit)));
    }

    @PatchMapping("/api/v1/admin/payouts/{payoutId}/release")
    public ApiResponse<PayoutResponse> release(
        @PathVariable Long payoutId,
        @AuthenticationPrincipal CustomUserDetails admin
    ) {
        return ApiResponse.ok(
            "Đã xác nhận giải ngân 85% cho Host",
            escrow.releasePayout(payoutId, admin.getId())
        );
    }
}
