package com.angiangstay.module.pricing.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.pricing.dto.PricingDtos.*;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class PricingController {

    private final DynamicPricingService service;

    @PostMapping("/api/v1/public/pricing/preview")
    public ApiResponse<PricePreviewResponse> previewPrice(@Valid @RequestBody PricePreviewRequest r) {
        return ApiResponse.ok(service.previewPrice(r));
    }

    @GetMapping("/api/v1/public/pricing/rules")
    public ApiResponse<List<PricingRuleResponse>> listPublicRules() {
        return ApiResponse.ok(service.listPricingRules());
    }

    @PostMapping("/api/v1/admin/pricing-rules")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<PricingRuleResponse> createRule(@Valid @RequestBody PricingRuleRequest r) {
        return ApiResponse.ok("Tạo quy tắc giá thành công", service.createPricingRule(r));
    }

    @DeleteMapping("/api/v1/admin/pricing-rules/{id}")
    public ApiResponse<Void> deleteRule(@PathVariable Long id) {
        service.deletePricingRule(id);
        return ApiResponse.ok("Đã xóa quy tắc giá", null);
    }
}
