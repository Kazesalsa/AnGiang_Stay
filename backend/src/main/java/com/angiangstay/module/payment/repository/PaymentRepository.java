package com.angiangstay.module.payment.repository;

import com.angiangstay.common.enums.PaymentStatus;
import com.angiangstay.module.payment.entity.Payment;
import jakarta.persistence.LockModeType;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    Optional<Payment> findByTxId(String txId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Payment p WHERE p.txId = :txId")
    Optional<Payment> findByTxIdForUpdate(@Param("txId") String txId);

    boolean existsByTxId(String txId);
    List<Payment> findByBooking_Id(Long bookingId);
    Optional<Payment> findFirstByBooking_IdAndStatusOrderByIdDesc(Long bookingId, PaymentStatus status);
}
