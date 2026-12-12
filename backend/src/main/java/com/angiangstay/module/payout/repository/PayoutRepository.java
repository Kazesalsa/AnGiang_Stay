package com.angiangstay.module.payout.repository;

import com.angiangstay.common.enums.PayoutStatus;
import com.angiangstay.module.payout.entity.Payout;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PayoutRepository extends JpaRepository<Payout, Long> {

    Optional<Payout> findByBooking_Id(Long bookingId);

    boolean existsByBooking_Id(Long bookingId);

    List<Payout> findByHost_Id(Long hostId);

    Page<Payout> findByHost_Id(Long hostId, Pageable pageable);

    Page<Payout> findByStatus(PayoutStatus status, Pageable pageable);
}
