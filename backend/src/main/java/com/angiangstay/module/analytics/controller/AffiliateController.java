package com.angiangstay.module.analytics.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.AffiliateReportItem;
import com.angiangstay.module.analytics.service.AnalyticsService;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class AffiliateController {

    private final AnalyticsService analyticsService;

    @PostMapping("/api/v1/public/affiliates/{code}/click")
    public ApiResponse<Map<String, Object>> recordClick(@PathVariable String code) {
        boolean counted = analyticsService.trackAffiliateClick(code);
        return ApiResponse.ok(Map.of("code", code, "counted", counted));
    }

    @GetMapping("/api/v1/admin/affiliates")
    public ApiResponse<List<AffiliateReportItem>> listAffiliateReport() {
        return ApiResponse.ok(analyticsService.getAffiliateReport());
    }
}
