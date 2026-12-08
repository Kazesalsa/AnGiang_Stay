package com.angiangstay.module.booking.repository;

import com.angiangstay.module.booking.entity.BookingNight;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BookingNightRepository extends JpaRepository<BookingNight, Long> {

    List<BookingNight> findByBooking_IdOrderByStayDateAsc(Long bookingId);
}
