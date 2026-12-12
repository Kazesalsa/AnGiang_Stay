package com.angiangstay.module.booking.dto;

import com.angiangstay.common.enums.BookingStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BookingResponse {

    private Long id;
    private String bookingCode;
    private Long customerId;
    private String customerName;
    private String customerEmail;
    private String customerPhone;
    private Long homestayId;
    private String homestayName;
    private String homestaySlug;
    private Long roomId;
    private String roomCode;
    private String roomTypeName;
    private LocalDate checkIn;
    private LocalDate checkOut;
    private Integer nights;
    private Integer guests;
    private BigDecimal roomRevenue;
    private BigDecimal experienceRevenue;
    private String voucherCode;
    private BigDecimal voucherDiscount;
    private BigDecimal totalAmount;
    private BookingStatus status;
    private LocalDateTime holdExpiresAt;
    private LocalDateTime checkedInAt;
    private LocalDateTime checkedOutAt;
    private LocalDateTime cancelledAt;
    private BigDecimal refundRate;
    private BigDecimal refundAmount;
    private LocalDateTime createdAt;
    private List<BookingNightDto> nightDetails;
    private List<BookingExperienceDto> experienceDetails;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BookingNightDto {
        private LocalDate stayDate;
        private BigDecimal basePrice;
        private BigDecimal factor;
        private BigDecimal nightPrice;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BookingExperienceDto {
        private Long experienceId;
        private String experienceName;
        private Integer quantity;
        private BigDecimal unitPrice;
        private BigDecimal subtotal;
    }
}
