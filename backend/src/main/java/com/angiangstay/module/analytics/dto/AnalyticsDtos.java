package com.angiangstay.module.analytics.dto;

import com.fasterxml.jackson.annotation.JsonAlias;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Bộ DTO cho toàn bộ API Analytics Dashboard BI & Event Tracking (TV3).
 */
public final class AnalyticsDtos {

    private AnalyticsDtos() {
    }

    public record EscrowSummary(
            BigDecimal totalCollected,
            BigDecimal totalRefunded,
            BigDecimal host85Total,
            BigDecimal platform15Total,
            BigDecimal experienceMarginTotal,
            BigDecimal voucherCostTotal,
            BigDecimal partnerCostTotal,
            BigDecimal platformNetRevenue,
            BigDecimal maxEscrowBalanceDiff
    ) {
    }

    public record OverviewResponse(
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
    ) {
    }

    public record DailyOccupancyRevparPoint(
            LocalDate stayDate,
            long occupiedRoomNights,
            int availableRooms,
            double occupancyRatePct,
            BigDecimal roomRevenue,
            BigDecimal adr,
            BigDecimal revpar,
            String seasonTag
    ) {
    }

    public record SeasonSummaryItem(
            String seasonTag,
            String seasonLabel,
            int dayCount,
            long occupiedRoomNights,
            double avgOccupancyRatePct,
            BigDecimal avgRevpar,
            BigDecimal totalRoomRevenue
    ) {
    }

    public record OccupancyRevparResponse(
            LocalDate fromDate,
            LocalDate toDate,
            String zoneCode,
            List<DailyOccupancyRevparPoint> dailySeries,
            List<SeasonSummaryItem> seasonBreakdown
    ) {
    }

    public record ZoneSummaryItem(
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
    ) {
    }

    public record HomestayDrilldownItem(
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
    ) {
    }

    public record FunnelStepItem(
            int stepOrder,
            String eventName,
            String label,
            long eventCount,
            long uniqueSessions,
            double conversionFromTopPct,
            double stepConversionPct
    ) {
    }

    public record TrafficAttributionItem(
            String utmSource,
            long uniqueSessions,
            long pageViews,
            long purchases,
            double conversionRatePct,
            BigDecimal attributedGmv
    ) {
    }

    public record DeviceBreakdownItem(
            String deviceType,
            long eventCount,
            long uniqueSessions,
            long purchases
    ) {
    }

    public record FunnelTrafficResponse(
            LocalDate fromDate,
            LocalDate toDate,
            String zoneCode,
            String utmSource,
            String deviceType,
            List<FunnelStepItem> funnelSteps,
            List<TrafficAttributionItem> trafficBySource,
            List<DeviceBreakdownItem> deviceBreakdown
    ) {
    }

    public record SecurityTypeSummary(
            String eventType,
            long alertCount,
            double sharePct
    ) {
    }

    public record SecurityDailyPoint(
            LocalDate logDate,
            String eventType,
            long alertCount
    ) {
    }

    public record SecurityLogItem(
            long id,
            String eventType,
            Long userId,
            String roleSnapshot,
            String ipAddress,
            String targetResource,
            String detail,
            LocalDateTime createdAt
    ) {
    }

    public record SecurityMonitorResponse(
            LocalDate fromDate,
            LocalDate toDate,
            long totalAlerts,
            long paymentFailedCount,
            long paymentTotalCount,
            double paymentErrorRatePct,
            long abnormalCancellationCount,
            List<SecurityTypeSummary> byType,
            List<SecurityDailyPoint> dailySeries,
            List<SecurityLogItem> recentLogs
    ) {
    }

    public record TrackingEventRequest(
            @JsonAlias({"session_id", "sessionId"})
            String sessionId,
            @JsonAlias({"event_type", "event_name", "eventName", "eventType"})
            String eventName,
            @JsonAlias({"utm_source", "utmSource"})
            String utmSource,
            @JsonAlias({"utm_campaign", "utmCampaign"})
            String utmCampaign,
            @JsonAlias({"device_type", "deviceType"})
            String deviceType,
            @JsonAlias({"user_id", "userId"})
            Long userId,
            @JsonAlias({"booking_id", "bookingId"})
            Long bookingId,
            @JsonAlias({"is_demo", "isDemo"})
            Boolean isDemo
    ) {
    }

    public record TrackingEventReceipt(
            long id,
            String sessionId,
            String eventName,
            String utmSource,
            String deviceType,
            LocalDateTime eventTime
    ) {
    }
}
