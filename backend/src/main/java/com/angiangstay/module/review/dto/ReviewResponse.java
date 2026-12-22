package com.angiangstay.module.review.dto;

import com.angiangstay.module.review.entity.Review;
import java.time.LocalDateTime;

public record ReviewResponse(
    Long id,
    Long bookingId,
    String bookingCode,
    Long homestayId,
    String homestayName,
    Long userId,
    String reviewerName,
    Short rating,
    String comment,
    LocalDateTime createdAt
) {
    public static ReviewResponse from(Review r) {
        return new ReviewResponse(
            r.getId(),
            r.getBooking().getId(),
            r.getBooking().getBookingCode(),
            r.getHomestay().getId(),
            r.getHomestay().getName(),
            r.getUser().getId(),
            r.getUser().getFullName(),
            r.getRating(),
            r.getComment(),
            r.getCreatedAt()
        );
    }
}
