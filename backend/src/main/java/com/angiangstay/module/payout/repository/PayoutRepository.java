package com.angiangstay.module.payout.repository;

import com.angiangstay.common.enums.PayoutStatus;
import com.angiangstay.module.payout.entity.Payout;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface PayoutRepository extends JpaRepository<Payout, Long> {

    Optional<Payout> findByBooking_Id(Long bookingId);

    Page<Payout> findByHost_Id(Long hostId, Pageable pageable);

    @Query("""
            SELECT p FROM Payout p
            WHERE p.status IN :statuses
              AND LOWER(CONCAT(p.booking.bookingCode, ' ', p.host.fullName)) LIKE :kw
            """)
    Page<Payout> searchAdminPayouts(
            @Param("statuses") List<PayoutStatus> statuses,
            @Param("kw") String kwPattern,
            Pageable pageable
    );
}
