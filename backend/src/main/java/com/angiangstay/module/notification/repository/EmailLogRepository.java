package com.angiangstay.module.notification.repository;

import com.angiangstay.common.enums.EmailType;
import com.angiangstay.module.notification.entity.EmailLog;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmailLogRepository extends JpaRepository<EmailLog, Long> {

    boolean existsByBooking_IdAndEmailType(Long bookingId, EmailType emailType);
}
