package com.angiangstay.module.booking.dto;

import com.angiangstay.common.enums.BookingStatus;
import com.angiangstay.module.pricing.dto.PricingDtos.ExperienceItemRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import lombok.Builder;

public final class BookingDtos {

    private BookingDtos() {}

    public record CreateBookingRequest(
        @NotNull(message = "Phòng không được để trống") Long roomId,
        @NotNull(message = "Ngày nhận phòng không được để trống") LocalDate checkIn,
        @NotNull(message = "Ngày trả phòng không được để trống") LocalDate checkOut,
        @NotNull(message = "Số lượng khách không được để trống")
        @Min(value = 1, message = "Số khách tối thiểu là 1")
        @Max(value = 50, message = "Số khách tối đa là 50")
        Integer guests,
        @Valid
        @Size(max = 20, message = "Tối đa 20 trải nghiệm mỗi đơn")
        List<ExperienceItemRequest> experiences,
        @Size(max = 40, message = "Mã Voucher tối đa 40 ký tự") String voucherCode,
        String utmSource,
        String utmMedium,
        String utmCampaign,
        String affiliateCode,
        String sessionId,
        String deviceType
    ) {
        public CreateBookingRequest {
            experiences = experiences == null ? List.of() : experiences;
            utmSource = clean(utmSource, 100, true);
            utmMedium = clean(utmMedium, 100, true);
            utmCampaign = clean(utmCampaign, 150, false);
            affiliateCode = clean(affiliateCode, 40, false);
            sessionId = clean(sessionId, 80, false);
            deviceType = clean(deviceType, 20, false);
        }

        private static String clean(String s, int max, boolean lower) {
            if (s == null) return null;
            String c = s.replaceAll("[^\\p{L}\\p{N}_.:+ -]", "").trim();
            c = c.length() > max ? c.substring(0, max) : c;
            return c.isEmpty() ? null : lower ? c.toLowerCase(Locale.ROOT) : c;
        }
    }

    @Builder
    public record BookingResponse(
        Long id,
        String bookingCode,
        Long customerId,
        String customerName,
        String customerEmail,
        String customerPhone,
        Long homestayId,
        String homestayName,
        String homestaySlug,
        Long roomId,
        String roomCode,
        String roomTypeName,
        LocalDate checkIn,
        LocalDate checkOut,
        Integer nights,
        Integer guests,
        BigDecimal roomRevenue,
        BigDecimal experienceRevenue,
        String voucherCode,
        BigDecimal voucherDiscount,
        BigDecimal totalAmount,
        BookingStatus status,
        LocalDateTime holdExpiresAt,
        LocalDateTime checkedInAt,
        LocalDateTime checkedOutAt,
        LocalDateTime cancelledAt,
        BigDecimal refundRate,
        BigDecimal refundAmount,
        LocalDateTime createdAt,
        List<BookingNightDto> nightDetails,
        List<BookingExperienceDto> experienceDetails
    ) {
        public record BookingNightDto(
            LocalDate stayDate,
            BigDecimal basePrice,
            BigDecimal factor,
            BigDecimal nightPrice
        ) {}

        public record BookingExperienceDto(
            Long experienceId,
            String experienceName,
            Integer quantity,
            BigDecimal unitPrice,
            BigDecimal subtotal
        ) {}
    }
}
