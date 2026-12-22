package com.angiangstay.module.booking.repository;

import com.angiangstay.module.booking.entity.BookingNight;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingNightRepository extends JpaRepository<BookingNight, Long> {
    List<BookingNight> findByBooking_IdOrderByStayDateAsc(Long bookingId);
}
