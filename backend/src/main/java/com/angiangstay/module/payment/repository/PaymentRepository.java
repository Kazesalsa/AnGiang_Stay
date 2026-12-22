package com.angiangstay.module.payment.repository;

import com.angiangstay.common.enums.PaymentStatus;
import com.angiangstay.module.payment.entity.Payment;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    Optional<Payment> findByTxId(String txId);
    boolean existsByTxId(String txId);
    List<Payment> findByBooking_Id(Long bookingId);
    Optional<Payment> findFirstByBooking_IdAndStatusOrderByIdDesc(Long bookingId, PaymentStatus status);
}
