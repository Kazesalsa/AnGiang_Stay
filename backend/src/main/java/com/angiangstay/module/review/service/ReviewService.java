package com.angiangstay.module.review.service;

import com.angiangstay.common.enums.BookingStatus;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.exception.UnauthorizedAccessException;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.booking.repository.BookingRepository;
import com.angiangstay.module.homestay.repository.HomestayRepository;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import com.angiangstay.module.review.dto.CreateReviewRequest;
import com.angiangstay.module.review.dto.ReviewResponse;
import com.angiangstay.module.review.entity.Review;
import com.angiangstay.module.review.repository.ReviewRepository;
import java.time.LocalDateTime;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final BookingRepository bookingRepository;
    private final HomestayRepository homestayRepository;

    @Transactional(readOnly = true)
    public PageResponse<ReviewResponse> listHomestayReviews(Long homestayId, int page, int size) {
        if (!homestayRepository.existsById(homestayId)) {
            throw new ResourceNotFoundException("Không tìm thấy Homestay id=" + homestayId);
        }
        PageRequest pageable = PageRequest.of(
            Math.max(0, page),
            Math.max(1, Math.min(size, 50)),
            Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"))
        );
        return PageResponse.from(
            reviewRepository.findByHomestay_Id(homestayId, pageable).map(ReviewResponse::from)
        );
    }

    @Transactional
    public ReviewResponse createReview(CustomUserDetails user, CreateReviewRequest req) {
        Booking booking = bookingRepository
            .findById(req.bookingId())
            .orElseThrow(() ->
                new ResourceNotFoundException("Không tìm thấy đơn đặt phòng id=" + req.bookingId())
            );
        if (!booking.getUser().getId().equals(user.getId())) {
            // strict: only the guest who stayed may review
            throw new UnauthorizedAccessException("Bạn không có quyền thao tác trên đơn đặt phòng này");
        }
        if (booking.getStatus() != BookingStatus.COMPLETED) {
            throw new BusinessException(
                "BOOKING_NOT_COMPLETED",
                "Chỉ có thể gửi đánh giá sau khi hoàn tất lưu trú (COMPLETED)"
            );
        }
        if (reviewRepository.existsByBooking_Id(booking.getId())) {
            throw new BusinessException(
                HttpStatus.CONFLICT,
                "REVIEW_ALREADY_EXISTS",
                "Đơn hàng " + booking.getBookingCode() + " đã được đánh giá trước đó"
            );
        }
        return ReviewResponse.from(
            reviewRepository.save(
                Review.builder()
                    .booking(booking)
                    .user(booking.getUser())
                    .homestay(booking.getHomestay())
                    .rating(req.rating())
                    .comment(req.comment().trim())
                    .createdAt(LocalDateTime.now(DynamicPricingService.VN_ZONE))
                    .build()
            )
        );
    }

    @Transactional
    public void deleteReview(Long reviewId) {
        if (!reviewRepository.existsById(reviewId)) {
            throw new ResourceNotFoundException("Không tìm thấy đánh giá id=" + reviewId);
        }
        reviewRepository.deleteById(reviewId);
    }
}
