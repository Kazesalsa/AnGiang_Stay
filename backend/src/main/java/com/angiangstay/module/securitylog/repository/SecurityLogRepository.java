package com.angiangstay.module.securitylog.repository;

import com.angiangstay.common.enums.SecurityEventType;
import com.angiangstay.module.securitylog.entity.SecurityLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SecurityLogRepository extends JpaRepository<SecurityLog, Long> {

    Page<SecurityLog> findByEventTypeOrderByCreatedAtDesc(SecurityEventType eventType, Pageable pageable);
}
