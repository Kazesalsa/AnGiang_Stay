package com.angiangstay.module.payout.controller;

import com.angiangstay.common.enums.PayoutStatus;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.payout.dto.HostPayoutSummaryResponse;
import com.angiangstay.module.payout.dto.PayoutResponse;
import com.angiangstay.module.payout.service.EscrowSettlementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Payouts - Escrow 85/15", description = "Host xem thống kê doanh thu 85% & lịch sử đối soát; Admin xác nhận giải ngân")
@RestController
@RequiredArgsConstructor
public class PayoutController {

    private final EscrowSettlementService escrowSettlementService;

    @Operation(summary = "Host xem tổng hợp doanh thu 85% và công nợ chờ giải ngân")
    @PreAuthorize("hasAnyRole('HOST', 'ADMIN')")
    @GetMapping("/api/v1/host/payouts/summary")
    public ResponseEntity<ApiResponse<HostPayoutSummaryResponse>> getHostSummary(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(ApiResponse.ok(escrowSettlementService.getHostSummary(currentUser.getId())));
    }

    @Operation(summary = "Host xem lịch sử các khoản đối soát 85/15 của mình")
    @PreAuthorize("hasAnyRole('HOST', 'ADMIN')")
    @GetMapping("/api/v1/host/payouts")
    public ResponseEntity<ApiResponse<PageResponse<PayoutResponse>>> listHostPayouts(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 100), Sort.by(Sort.Direction.DESC, "id"));
        return ResponseEntity.ok(ApiResponse.ok(escrowSettlementService.listHostPayouts(currentUser.getId(), pageable)));
    }

    @Operation(summary = "Admin xem danh sách đối soát Escrow toàn hệ thống (lọc PENDING / PAID)")
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/api/v1/admin/payouts")
    public ResponseEntity<ApiResponse<PageResponse<PayoutResponse>>> listAdminPayouts(
            @RequestParam(required = false) PayoutStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 100), Sort.by(Sort.Direction.DESC, "id"));
        return ResponseEntity.ok(ApiResponse.ok(escrowSettlementService.listAdminPayouts(status, pageable)));
    }

    @Operation(summary = "Admin xác nhận đã giải ngân 85% cho Host (PENDING -> PAID)")
    @PreAuthorize("hasRole('ADMIN')")
    @PatchMapping("/api/v1/admin/payouts/{payoutId}/release")
    public ResponseEntity<ApiResponse<PayoutResponse>> releasePayout(
            @PathVariable Long payoutId,
            @AuthenticationPrincipal CustomUserDetails admin
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Đã xác nhận giải ngân 85% cho Host",
                escrowSettlementService.releasePayout(payoutId, admin.getId())));
    }
}
