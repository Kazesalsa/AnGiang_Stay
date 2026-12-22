package com.angiangstay.module.booking.repository;

import com.angiangstay.module.booking.entity.BookingExperience;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingExperienceRepository extends JpaRepository<BookingExperience, Long> {
    List<BookingExperience> findByBooking_Id(Long bookingId);
}
