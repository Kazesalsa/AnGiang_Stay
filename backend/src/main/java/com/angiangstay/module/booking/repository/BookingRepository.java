package com.angiangstay.module.booking.repository;

import com.angiangstay.common.enums.BookingStatus;
import com.angiangstay.module.booking.entity.Booking;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    Optional<Booking> findByBookingCode(String bookingCode);

    Page<Booking> findByUser_IdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    Page<Booking> findByHomestay_Host_IdOrderByCreatedAtDesc(Long hostId, Pageable pageable);

    List<Booking> findByStatusAndHoldExpiresAtBefore(BookingStatus status, LocalDateTime cutoff);

    @Query("""
            SELECT COUNT(b) > 0 FROM Booking b
            WHERE b.room.id = :roomId
              AND b.status IN :activeStatuses
              AND b.checkIn < :checkOut
              AND b.checkOut > :checkIn
            """)
    boolean hasOverlappingBooking(
            @Param("roomId") Long roomId,
            @Param("activeStatuses") Collection<BookingStatus> activeStatuses,
            @Param("checkIn") LocalDate checkIn,
            @Param("checkOut") LocalDate checkOut
    );

    @Query("""
            SELECT b FROM Booking b
            WHERE b.room.id = :roomId
              AND b.status IN :activeStatuses
              AND b.checkIn < :rangeEnd
              AND b.checkOut > :rangeStart
            ORDER BY b.checkIn ASC
            """)
    List<Booking> findActiveBookingsInRange(
            @Param("roomId") Long roomId,
            @Param("activeStatuses") Collection<BookingStatus> activeStatuses,
            @Param("rangeStart") LocalDate rangeStart,
            @Param("rangeEnd") LocalDate rangeEnd
    );

    @Query("""
            SELECT b FROM Booking b
            JOIN FETCH b.user
            JOIN FETCH b.homestay h
            JOIN FETCH h.zone
            JOIN FETCH h.host
            WHERE b.status = 'CONFIRMED'
              AND b.isDemo = false
              AND b.checkIn = :checkInDate
            """)
    List<Booking> findBookingsForCheckinGuide(@Param("checkInDate") LocalDate checkInDate);

    @Query("""
            SELECT b FROM Booking b
            JOIN FETCH b.user
            JOIN FETCH b.homestay h
            JOIN FETCH h.zone
            WHERE b.status = 'CONFIRMED'
              AND b.isDemo = false
              AND b.checkIn <= :today
              AND b.checkOut > :today
            """)
    List<Booking> findBookingsForTourUpsell(@Param("today") LocalDate today);
}
