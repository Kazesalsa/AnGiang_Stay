package com.angiangstay.module.payment.repository;

import com.angiangstay.common.enums.PaymentStatus;
import com.angiangstay.module.payment.entity.Payment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    Optional<Payment> findByTxId(String txId);

    boolean existsByTxId(String txId);

    List<Payment> findByBooking_Id(Long bookingId);

    Optional<Payment> findFirstByBooking_IdAndStatusOrderByIdDesc(Long bookingId, PaymentStatus status);
}
