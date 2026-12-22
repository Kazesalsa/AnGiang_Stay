package com.angiangstay.module.review.repository;

import com.angiangstay.module.review.entity.Review;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReviewRepository extends JpaRepository<Review, Long> {
    boolean existsByBooking_Id(Long bookingId);

    @EntityGraph(attributePaths = { "booking", "homestay", "user" })
    Page<Review> findByHomestay_Id(Long homestayId, Pageable pageable);
}
