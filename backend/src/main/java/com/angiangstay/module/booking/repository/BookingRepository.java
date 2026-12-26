package com.angiangstay.module.booking.repository;

import com.angiangstay.common.enums.BookingStatus;
import com.angiangstay.module.booking.entity.Booking;
import java.time.*;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, Long> {
    boolean existsByBookingCode(String bookingCode);
    boolean existsByUser_IdAndVoucher_IdAndStatusIn(
        Long userId,
        Long voucherId,
        Collection<BookingStatus> statuses
    );
    long countByUser_IdAndStatusAndCancelledAtAfter(
        Long userId,
        BookingStatus status,
        LocalDateTime after
    );
    long countByUser_IdAndCreatedAtAfter(Long userId, LocalDateTime after);
    Page<Booking> findByUser_IdOrderByCreatedAtDesc(Long userId, Pageable pageable);
    List<Booking> findByStatusAndHoldExpiresAtBefore(BookingStatus status, LocalDateTime cutoff);

    @Modifying
    @Query(
        "UPDATE Voucher v SET v.usedCount = v.usedCount + 1 WHERE v.id = :id AND v.usedCount < v.usageLimit"
    )
    int incrementVoucherUsage(@Param("id") Long voucherId);

    @Modifying
    @Query("UPDATE Voucher v SET v.usedCount = v.usedCount - 1 WHERE v.id = :id AND v.usedCount > 0")
    int decrementVoucherUsage(@Param("id") Long voucherId);

    @Query(value = "SELECT id FROM affiliates WHERE LOWER(code) = LOWER(:code)", nativeQuery = true)
    Optional<Long> findAffiliateIdByCode(@Param("code") String code);

    @Query(
        "SELECT b FROM Booking b JOIN b.user u WHERE b.homestay.host.id = :hostId AND b.status IN :statuses AND (LOWER(b.bookingCode) LIKE :kw OR LOWER(u.fullName) LIKE :kw OR u.phone LIKE :phone)"
    )
    Page<Booking> searchHostBookings(
        @Param("hostId") Long hostId,
        @Param("statuses") Collection<BookingStatus> statuses,
        @Param("kw") String kw,
        @Param("phone") String phone,
        Pageable p
    );

    @Query(
        "SELECT COUNT(b) > 0 FROM Booking b WHERE b.room.id = :roomId AND b.status IN :activeStatuses AND b.checkIn < :checkOut AND b.checkOut > :checkIn"
    )
    boolean hasOverlappingBooking(
        @Param("roomId") Long roomId,
        @Param("activeStatuses") Collection<BookingStatus> activeStatuses,
        @Param("checkIn") LocalDate checkIn,
        @Param("checkOut") LocalDate checkOut
    );

    @Query(
        "SELECT b FROM Booking b WHERE b.room.id = :roomId AND b.status IN :activeStatuses AND b.checkIn < :rangeEnd AND b.checkOut > :rangeStart ORDER BY b.checkIn ASC"
    )
    List<Booking> findActiveBookingsInRange(
        @Param("roomId") Long roomId,
        @Param("activeStatuses") Collection<BookingStatus> activeStatuses,
        @Param("rangeStart") LocalDate rangeStart,
        @Param("rangeEnd") LocalDate rangeEnd
    );

    @Query(
        "SELECT b FROM Booking b JOIN FETCH b.user JOIN FETCH b.homestay h JOIN FETCH h.zone JOIN FETCH h.host WHERE b.status = 'CONFIRMED' AND b.isDemo = false AND b.checkIn = :d"
    )
    List<Booking> findBookingsForCheckinGuide(@Param("d") LocalDate checkInDate);

    @Query(
        "SELECT b FROM Booking b JOIN FETCH b.user JOIN FETCH b.homestay h JOIN FETCH h.zone WHERE b.status = 'CONFIRMED' AND b.isDemo = false AND b.checkIn <= :d AND b.checkOut > :d"
    )
    List<Booking> findBookingsForTourUpsell(@Param("d") LocalDate today);
}
