package com.angiangstay.module.review.dto;

import com.angiangstay.module.review.entity.Review;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class ReviewResponse {

    private Long id;
    private Long bookingId;
    private String bookingCode;
    private Long homestayId;
    private String homestayName;
    private Long userId;
    private String reviewerName;
    private Short rating;
    private String comment;
    private LocalDateTime createdAt;

    public static ReviewResponse from(Review r) {
        return ReviewResponse.builder()
                .id(r.getId())
                .bookingId(r.getBooking().getId())
                .bookingCode(r.getBooking().getBookingCode())
                .homestayId(r.getHomestay().getId())
                .homestayName(r.getHomestay().getName())
                .userId(r.getUser().getId())
                .reviewerName(r.getUser().getFullName())
                .rating(r.getRating())
                .comment(r.getComment())
                .createdAt(r.getCreatedAt())
                .build();
    }
}
