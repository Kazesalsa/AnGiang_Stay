package com.angiangstay.module.review.service;

import com.angiangstay.common.enums.BookingStatus;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.common.security.OwnershipChecker;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.booking.repository.BookingRepository;
import com.angiangstay.module.homestay.repository.HomestayRepository;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import com.angiangstay.module.review.dto.CreateReviewRequest;
import com.angiangstay.module.review.dto.ReviewResponse;
import com.angiangstay.module.review.entity.Review;
import com.angiangstay.module.review.repository.ReviewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final BookingRepository bookingRepository;
    private final HomestayRepository homestayRepository;
    private final OwnershipChecker ownershipChecker;

    @Transactional(readOnly = true)
    public PageResponse<ReviewResponse> listHomestayReviews(Long homestayId, Pageable pageable) {
        if (!homestayRepository.existsById(homestayId)) {
            throw new ResourceNotFoundException("Không tìm thấy Homestay id=" + homestayId);
        }
        return PageResponse.from(reviewRepository.findByHomestay_IdOrderByCreatedAtDesc(homestayId, pageable)
                .map(ReviewResponse::from));
    }

    @Transactional
    public ReviewResponse createReview(CustomUserDetails currentUser, CreateReviewRequest request) {
        Booking booking = bookingRepository.findById(request.getBookingId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt phòng id=" + request.getBookingId()));

        ownershipChecker.assertCustomerOwnsBooking(currentUser, booking);

        if (booking.getStatus() != BookingStatus.COMPLETED) {
            throw new BusinessException("BOOKING_NOT_COMPLETED",
                    "Chỉ có thể gửi đánh giá sau khi hoàn tất lưu trú (COMPLETED)");
        }
        if (reviewRepository.existsByBooking_Id(booking.getId())) {
            throw new BusinessException(HttpStatus.CONFLICT, "REVIEW_ALREADY_EXISTS",
                    "Đơn hàng " + booking.getBookingCode() + " đã được đánh giá trước đó");
        }

        Review saved = reviewRepository.save(Review.builder()
                .booking(booking)
                .user(booking.getUser())
                .homestay(booking.getHomestay())
                .rating(request.getRating())
                .comment(request.getComment().trim())
                .createdAt(LocalDateTime.now(DynamicPricingService.VN_ZONE))
                .build());
        return ReviewResponse.from(saved);
    }

    @Transactional
    public void deleteReview(Long reviewId) {
        if (!reviewRepository.existsById(reviewId)) {
            throw new ResourceNotFoundException("Không tìm thấy đánh giá id=" + reviewId);
        }
        reviewRepository.deleteById(reviewId);
    }
}
