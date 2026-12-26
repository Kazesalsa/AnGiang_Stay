package com.angiangstay.module.analytics.controller;

import static org.springframework.format.annotation.DateTimeFormat.ISO.DATE;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.analytics.dto.AnalyticsDtos.*;
import com.angiangstay.module.analytics.service.AnalyticsService;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** REST API cho Interactive BI Dashboard của Admin (/api/v1/admin/** -> ROLE_ADMIN). */
@RestController
@RequestMapping("/api/v1/admin/analytics")
@RequiredArgsConstructor
public class AnalyticsController {

    private final AnalyticsService svc;

    private static <T> ResponseEntity<ApiResponse<T>> ok(T data) {
        return ResponseEntity.ok(ApiResponse.ok(data));
    }

    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<OverviewResponse>> getOverview(
        @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate fromDate,
        @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate toDate,
        @RequestParam(required = false) String zoneCode,
        @RequestParam(required = false) String utmSource,
        @RequestParam(required = false) String deviceType
    ) {
        return ok(svc.getOverview(fromDate, toDate, zoneCode, utmSource, deviceType));
    }

    @GetMapping("/occupancy-revpar")
    public ResponseEntity<ApiResponse<OccupancyRevparResponse>> getOccupancyRevpar(
        @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate fromDate,
        @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate toDate,
        @RequestParam(required = false) String zoneCode
    ) {
        return ok(svc.getOccupancyRevpar(fromDate, toDate, zoneCode));
    }

    @GetMapping("/zones")
    public ResponseEntity<ApiResponse<List<ZoneSummaryItem>>> getZones(
        @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate fromDate,
        @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate toDate
    ) {
        return ok(svc.getZoneSummaries(fromDate, toDate));
    }

    @GetMapping("/zones/{zoneCode}/homestays")
    public ResponseEntity<ApiResponse<List<HomestayDrilldownItem>>> getZoneHomestays(
        @PathVariable String zoneCode,
        @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate fromDate,
        @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate toDate
    ) {
        return ok(svc.getHomestaysByZone(zoneCode, fromDate, toDate));
    }

    @GetMapping("/funnel-traffic")
    public ResponseEntity<ApiResponse<FunnelTrafficResponse>> getFunnelTraffic(
        @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate fromDate,
        @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate toDate,
        @RequestParam(required = false) String zoneCode,
        @RequestParam(required = false) String utmSource,
        @RequestParam(required = false) String deviceType
    ) {
        return ok(svc.getFunnelAndTraffic(fromDate, toDate, zoneCode, utmSource, deviceType));
    }

    @GetMapping("/security")
    public ResponseEntity<ApiResponse<SecurityMonitorResponse>> getSecurityMonitor(
        @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate fromDate,
        @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate toDate,
        @RequestParam(required = false) String eventType,
        @RequestParam(required = false, defaultValue = "50") Integer limit
    ) {
        return ok(svc.getSecurityMonitor(fromDate, toDate, eventType, limit));
    }
}
