package com.angiangstay.module.homestay.repository;

import com.angiangstay.common.enums.ApprovalStatus;
import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.homestay.entity.Homestay;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface HomestayRepository extends JpaRepository<Homestay, Long> {

    Optional<Homestay> findBySlug(String slug);

    boolean existsBySlug(String slug);

    List<Homestay> findByHost_Id(Long hostId);

    Page<Homestay> findByApprovalStatus(ApprovalStatus status, Pageable pageable);

    Page<Homestay> findByZone_CodeAndApprovalStatus(ZoneCode zoneCode, ApprovalStatus status, Pageable pageable);
}
