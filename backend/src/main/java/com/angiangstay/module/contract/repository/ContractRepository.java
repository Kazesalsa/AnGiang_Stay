package com.angiangstay.module.contract.repository;

import com.angiangstay.module.contract.entity.Contract;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContractRepository extends JpaRepository<Contract, Long> {
    Optional<Contract> findByBooking_Id(Long bookingId);
    Optional<Contract> findByQrVerifyToken(String qrVerifyToken);
}
