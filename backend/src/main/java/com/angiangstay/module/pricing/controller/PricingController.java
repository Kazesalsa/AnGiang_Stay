package com.angiangstay.module.pricing.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.pricing.dto.*;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class PricingController {

    private final DynamicPricingService pricingService;

    @PostMapping("/api/v1/public/pricing/preview")
    public ResponseEntity<ApiResponse<PricePreviewResponse>> previewPrice(
            @Valid @RequestBody PricePreviewRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(pricingService.previewPrice(request)));
    }

    @GetMapping("/api/v1/public/pricing/rules")
    public ResponseEntity<ApiResponse<List<PricingRuleResponse>>> listPublicRules() {
        return ResponseEntity.ok(ApiResponse.ok(pricingService.listPricingRules()));
    }

    @PostMapping("/api/v1/admin/pricing-rules")
    public ResponseEntity<ApiResponse<PricingRuleResponse>> createRule(
            @Valid @RequestBody PricingRuleRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tạo quy tắc giá thành công", pricingService.createPricingRule(request)));
    }

    @DeleteMapping("/api/v1/admin/pricing-rules/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteRule(@PathVariable Long id) {
        pricingService.deletePricingRule(id);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa quy tắc giá", null));
    }
}
