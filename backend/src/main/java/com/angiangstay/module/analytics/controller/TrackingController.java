package com.angiangstay.module.analytics.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.TrackingEventReceipt;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.TrackingEventRequest;
import com.angiangstay.module.analytics.service.AnalyticsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public endpoint nhận sự kiện hành vi người dùng thực tế từ Frontend Tracking SDK (tracking.ts).
 * Đường dẫn /api/v1/public/** đã được permitAll() sẵn trong SecurityConfig.
 */
@RestController
@RequestMapping("/api/v1/public/tracking")
@RequiredArgsConstructor
public class TrackingController {

    private final AnalyticsService analyticsService;

    @PostMapping("/events")
    public ResponseEntity<ApiResponse<TrackingEventReceipt>> recordEvent(@RequestBody TrackingEventRequest request) {
        TrackingEventReceipt receipt = analyticsService.recordTrackingEvent(request);
        return ResponseEntity.ok(ApiResponse.ok("Đã ghi nhận sự kiện hành vi", receipt));
    }
}
