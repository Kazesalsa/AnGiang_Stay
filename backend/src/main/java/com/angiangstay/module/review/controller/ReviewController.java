package com.angiangstay.module.review.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.review.dto.CreateReviewRequest;
import com.angiangstay.module.review.dto.ReviewResponse;
import com.angiangstay.module.review.service.ReviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;

    /** Newest first; size bounded to 1..50. */
    @GetMapping("/api/v1/public/homestays/{homestayId}/reviews")
    public ApiResponse<PageResponse<ReviewResponse>> list(
        @PathVariable Long homestayId,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size
    ) {
        return ApiResponse.ok(reviewService.listHomestayReviews(homestayId, page, size));
    }

    @PostMapping("/api/v1/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ReviewResponse> create(
        @AuthenticationPrincipal CustomUserDetails user,
        @Valid @RequestBody CreateReviewRequest request
    ) {
        return ApiResponse.ok("Gửi đánh giá thành công", reviewService.createReview(user, request));
    }

    @DeleteMapping("/api/v1/admin/reviews/{reviewId}")
    public ApiResponse<Void> delete(@PathVariable Long reviewId) {
        reviewService.deleteReview(reviewId);
        return ApiResponse.ok("Đã xóa đánh giá", null);
    }
}
