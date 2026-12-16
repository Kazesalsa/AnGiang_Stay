package com.angiangstay.module.analytics.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.FunnelTrafficResponse;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.HomestayDrilldownItem;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.OccupancyRevparResponse;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.OverviewResponse;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.SecurityMonitorResponse;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.ZoneSummaryItem;
import com.angiangstay.module.analytics.service.AnalyticsService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

/**
 * REST API cho Interactive BI Dashboard của Admin (được bảo vệ bởi SecurityConfig: /api/v1/admin/** -> ROLE_ADMIN).
 */
@RestController
@RequestMapping("/api/v1/admin/analytics")
@RequiredArgsConstructor
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<OverviewResponse>> getOverview(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) String zoneCode
    ) {
        return ResponseEntity.ok(ApiResponse.ok(analyticsService.getOverview(fromDate, toDate, zoneCode)));
    }

    @GetMapping("/occupancy-revpar")
    public ResponseEntity<ApiResponse<OccupancyRevparResponse>> getOccupancyRevpar(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) String zoneCode
    ) {
        return ResponseEntity.ok(ApiResponse.ok(analyticsService.getOccupancyRevpar(fromDate, toDate, zoneCode)));
    }

    @GetMapping("/zones")
    public ResponseEntity<ApiResponse<List<ZoneSummaryItem>>> getZones(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate
    ) {
        return ResponseEntity.ok(ApiResponse.ok(analyticsService.getZoneSummaries(fromDate, toDate)));
    }

    @GetMapping("/zones/{zoneCode}/homestays")
    public ResponseEntity<ApiResponse<List<HomestayDrilldownItem>>> getZoneHomestays(
            @PathVariable String zoneCode,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate
    ) {
        return ResponseEntity.ok(ApiResponse.ok(analyticsService.getHomestaysByZone(zoneCode, fromDate, toDate)));
    }

    @GetMapping("/funnel-traffic")
    public ResponseEntity<ApiResponse<FunnelTrafficResponse>> getFunnelTraffic(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) String zoneCode,
            @RequestParam(required = false) String utmSource,
            @RequestParam(required = false) String deviceType
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                analyticsService.getFunnelAndTraffic(fromDate, toDate, zoneCode, utmSource, deviceType)
        ));
    }

    @GetMapping("/security")
    public ResponseEntity<ApiResponse<SecurityMonitorResponse>> getSecurityMonitor(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) String eventType,
            @RequestParam(required = false, defaultValue = "50") Integer limit
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                analyticsService.getSecurityMonitor(fromDate, toDate, eventType, limit)
        ));
    }
}
