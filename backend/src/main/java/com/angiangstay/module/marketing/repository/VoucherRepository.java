package com.angiangstay.module.marketing.repository;

import com.angiangstay.module.marketing.entity.Voucher;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface VoucherRepository extends JpaRepository<Voucher, Long> {

    Optional<Voucher> findByCodeIgnoreCase(String code);

    boolean existsByCodeIgnoreCase(String code);

    @Query("""
            SELECT v FROM Voucher v
            WHERE v.validFrom <= :now
              AND v.validTo >= :now
              AND v.usedCount < v.usageLimit
            ORDER BY v.validTo ASC, v.id DESC
            """)
    List<Voucher> findActiveVouchers(@Param("now") LocalDateTime now);
}
