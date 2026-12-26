package com.angiangstay.module.analytics.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.*;
import java.util.List;

/** DTO cho API Analytics Dashboard BI & Event Tracking. */
public interface AnalyticsDtos {
    record EscrowSummary(
        BigDecimal totalCollected,
        BigDecimal totalRefunded,
        BigDecimal host85Total,
        BigDecimal platform15Total,
        BigDecimal experienceMarginTotal,
        BigDecimal voucherCostTotal,
        BigDecimal partnerCostTotal,
        BigDecimal platformNetRevenue,
        BigDecimal maxEscrowBalanceDiff
    ) {}

    record OverviewResponse(
        LocalDate fromDate,
        LocalDate toDate,
        String zoneCode,
        int totalAvailableRooms,
        long totalAvailableRoomNights,
        long occupiedRoomNights,
        double occupancyRatePct,
        BigDecimal completedRoomRevenue,
        BigDecimal completedExperienceRevenue,
        BigDecimal gmv,
        BigDecimal adr,
        BigDecimal revpar,
        long completedBookings,
        long cancelledBookings,
        long expiredBookings,
        double cancellationRatePct,
        double avgLeadTimeDays,
        double funnelConversionRatePct,
        long totalSecurityAlerts,
        EscrowSummary escrow
    ) {}

    record DailyOccupancyRevparPoint(
        LocalDate stayDate,
        long occupiedRoomNights,
        int availableRooms,
        double occupancyRatePct,
        BigDecimal roomRevenue,
        BigDecimal adr,
        BigDecimal revpar,
        String seasonTag
    ) {}

    record SeasonSummaryItem(
        String seasonTag,
        String seasonLabel,
        int dayCount,
        long occupiedRoomNights,
        double avgOccupancyRatePct,
        BigDecimal avgRevpar,
        BigDecimal totalRoomRevenue
    ) {}

    record OccupancyRevparResponse(
        LocalDate fromDate,
        LocalDate toDate,
        String zoneCode,
        List<DailyOccupancyRevparPoint> dailySeries,
        List<SeasonSummaryItem> seasonBreakdown
    ) {}

    record ZoneSummaryItem(
        String zoneCode,
        String zoneName,
        double centerLat,
        double centerLng,
        int totalHomestays,
        int totalRooms,
        long completedBookings,
        long cancelledBookings,
        long occupiedRoomNights,
        double occupancyRatePct,
        BigDecimal completedRoomRevenue,
        BigDecimal completedExperienceRevenue,
        BigDecimal gmv,
        BigDecimal revpar,
        double avgRating
    ) {}

    record HomestayDrilldownItem(
        long homestayId,
        String homestayName,
        String slug,
        String zoneCode,
        int totalRooms,
        long completedBookings,
        long cancelledBookings,
        BigDecimal roomRevenue,
        BigDecimal experienceRevenue,
        BigDecimal gmv,
        double avgRating,
        int reviewCount
    ) {}

    record FunnelStepItem(
        int stepOrder,
        String eventName,
        String label,
        long eventCount,
        long uniqueSessions,
        double conversionFromTopPct,
        double stepConversionPct
    ) {}

    record TrafficAttributionItem(
        String utmSource,
        long uniqueSessions,
        long pageViews,
        long purchases,
        double conversionRatePct,
        BigDecimal attributedGmv
    ) {}

    record CampaignAttributionItem(
        String utmCampaign,
        long uniqueSessions,
        long pageViews,
        long purchases,
        double conversionRatePct
    ) {}

    record DeviceBreakdownItem(String deviceType, long eventCount, long uniqueSessions, long purchases) {}

    record FunnelTrafficResponse(
        LocalDate fromDate,
        LocalDate toDate,
        String zoneCode,
        String utmSource,
        String deviceType,
        List<FunnelStepItem> funnelSteps,
        List<TrafficAttributionItem> trafficBySource,
        List<DeviceBreakdownItem> deviceBreakdown,
        List<CampaignAttributionItem> trafficByCampaign
    ) {}

    record SecurityTypeSummary(String eventType, long alertCount, double sharePct) {}

    record SecurityDailyPoint(LocalDate logDate, String eventType, long alertCount) {}

    record PaymentErrorDailyPoint(
        LocalDate metricDate,
        long failedPayments,
        long totalPayments,
        double errorRatePct
    ) {}

    record SecurityRiskIndicator(
        String key,
        String label,
        String value,
        String riskLevel,
        String detail
    ) {}

    record SuspiciousAccountItem(
        long userId,
        String fullName,
        String email,
        long cancelledCount,
        String riskLevel
    ) {}

    record SuspiciousSessionItem(
        String sessionId,
        String utmSource,
        String deviceType,
        long eventCount,
        String riskLevel
    ) {}

    record AffiliateReportItem(
        long id,
        String code,
        String channel,
        long clickCount,
        long completedBookings,
        double conversionRatePct,
        BigDecimal totalGmv
    ) {}

    record SecurityLogItem(
        long id,
        String eventType,
        Long userId,
        String roleSnapshot,
        String ipAddress,
        String targetResource,
        String detail,
        LocalDateTime createdAt
    ) {}

    record SecurityMonitorResponse(
        LocalDate fromDate,
        LocalDate toDate,
        long totalAlerts,
        long paymentFailedCount,
        long paymentTotalCount,
        double paymentErrorRatePct,
        long abnormalCancellationCount,
        List<SecurityTypeSummary> byType,
        List<SecurityDailyPoint> dailySeries,
        List<SecurityLogItem> recentLogs,
        List<PaymentErrorDailyPoint> paymentErrorDaily,
        List<SecurityRiskIndicator> riskSummary,
        List<SuspiciousAccountItem> suspiciousAccounts,
        List<SuspiciousSessionItem> suspiciousSessions
    ) {}

    record TrackingEventRequest(
        @Size(max = 200) @JsonAlias({ "session_id", "sessionId" }) String sessionId,
        @Size(max = 100)
        @JsonAlias({ "event_type", "event_name", "eventName", "eventType" })
        String eventName,
        @Size(max = 200) @JsonAlias({ "utm_source", "utmSource" }) String utmSource,
        @Size(max = 200) @JsonAlias({ "utm_campaign", "utmCampaign" }) String utmCampaign,
        @Size(max = 200) @JsonAlias({ "utm_medium", "utmMedium" }) String utmMedium,
        @Size(max = 20) @JsonAlias({ "device_type", "deviceType" }) String deviceType,
        @JsonAlias({ "user_id", "userId" }) Long userId,
        @JsonAlias({ "booking_id", "bookingId" }) Long bookingId,
        @JsonAlias({ "is_demo", "isDemo" }) Boolean isDemo
    ) {}

    record TrackingEventReceipt(
        long id,
        String sessionId,
        String eventName,
        String utmSource,
        String deviceType,
        LocalDateTime eventTime
    ) {}
}
