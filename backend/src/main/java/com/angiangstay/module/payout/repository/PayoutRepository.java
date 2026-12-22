package com.angiangstay.module.payout.repository;

import com.angiangstay.common.enums.PayoutStatus;
import com.angiangstay.module.payout.entity.Payout;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PayoutRepository extends JpaRepository<Payout, Long> {
    Optional<Payout> findByBooking_Id(Long bookingId);

    /** Row lock so two concurrent releases cannot both flip the same payout to PAID. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Payout p WHERE p.id = :id")
    Optional<Payout> lockById(@Param("id") Long id);

    @EntityGraph(attributePaths = { "booking", "booking.homestay", "host" })
    Page<Payout> findByHost_Id(Long hostId, Pageable pageable);

    @EntityGraph(attributePaths = { "booking", "booking.homestay", "host" })
    @Query(
        """
        SELECT p FROM Payout p
        WHERE p.status IN :statuses
          AND LOWER(CONCAT(p.booking.bookingCode, ' ', p.host.fullName, ' ', p.booking.homestay.name)) LIKE :kw
        """
    )
    Page<Payout> searchAdminPayouts(
        @Param("statuses") List<PayoutStatus> statuses,
        @Param("kw") String kwPattern,
        Pageable pageable
    );

    /** Rows of [status, count, SUM(hostAmount)] for one host, aggregated in the database. */
    @Query(
        "SELECT p.status, COUNT(p), COALESCE(SUM(p.hostAmount), 0) FROM Payout p WHERE p.host.id = :hostId GROUP BY p.status"
    )
    List<Object[]> summarizeByHost(@Param("hostId") Long hostId);
}
