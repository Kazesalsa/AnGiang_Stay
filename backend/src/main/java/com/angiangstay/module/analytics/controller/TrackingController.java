package com.angiangstay.module.analytics.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.TrackingEventReceipt;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.TrackingEventRequest;
import com.angiangstay.module.analytics.service.AnalyticsService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Public endpoint nhận sự kiện hành vi từ Frontend Tracking SDK (permitAll trong SecurityConfig). */
@RestController
@RequestMapping("/api/v1/public/tracking")
@RequiredArgsConstructor
public class TrackingController {

    private final AnalyticsService analyticsService;

    @PostMapping("/events")
    public ResponseEntity<ApiResponse<TrackingEventReceipt>> recordEvent(
        @Valid @RequestBody TrackingEventRequest request,
        HttpServletRequest httpReq
    ) {
        String ip = httpReq.getHeader("X-Real-IP");
        if (ip == null || ip.isBlank()) {
            String xff = httpReq.getHeader("X-Forwarded-For");
            ip = xff != null && !xff.isBlank() ? xff.split(",")[0].trim() : httpReq.getRemoteAddr();
        }
        return ResponseEntity.ok(
            ApiResponse.ok("Đã ghi nhận sự kiện hành vi", analyticsService.recordTrackingEvent(request, ip))
        );
    }
}
