package com.angiangstay.module.pricing.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.pricing.dto.*;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Pricing - Dynamic Pricing & Rules", description = "Xem trước bảng giá động từng đêm (Public) & quản trị quy tắc giá (Admin)")
@RestController
@RequiredArgsConstructor
public class PricingController {

    private final DynamicPricingService pricingService;

    @Operation(summary = "Xem trước chi tiết giá từng đêm, trải nghiệm kèm và Voucher (Backend tính toán)")
    @PostMapping("/api/v1/public/pricing/preview")
    public ResponseEntity<ApiResponse<PricePreviewResponse>> previewPrice(
            @Valid @RequestBody PricePreviewRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(pricingService.previewPrice(request)));
    }

    @Operation(summary = "Xem danh sách quy tắc định giá linh hoạt")
    @GetMapping("/api/v1/public/pricing/rules")
    public ResponseEntity<ApiResponse<List<PricingRuleResponse>>> listPublicRules() {
        return ResponseEntity.ok(ApiResponse.ok(pricingService.listPricingRules()));
    }

    @Operation(summary = "Admin tạo quy tắc định giá linh hoạt mới")
    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/api/v1/admin/pricing-rules")
    public ResponseEntity<ApiResponse<PricingRuleResponse>> createRule(
            @Valid @RequestBody PricingRuleRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tạo quy tắc giá thành công", pricingService.createPricingRule(request)));
    }

    @Operation(summary = "Admin xóa quy tắc định giá")
    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/api/v1/admin/pricing-rules/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteRule(@PathVariable Long id) {
        pricingService.deletePricingRule(id);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa quy tắc giá", null));
    }
}
