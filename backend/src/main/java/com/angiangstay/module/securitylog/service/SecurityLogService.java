package com.angiangstay.module.securitylog.service;

import com.angiangstay.common.enums.SecurityEventType;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.securitylog.entity.SecurityLog;
import com.angiangstay.module.securitylog.repository.SecurityLogRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Ghi nhận 05 loại sự kiện an toàn vào security_logs bằng REQUIRES_NEW
 * để log vẫn được lưu kể cả khi transaction nghiệp vụ bị rollback (401/403/429).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SecurityLogService {

    private final SecurityLogRepository securityLogRepository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void log(SecurityEventType eventType,
                    User user,
                    String roleSnapshot,
                    HttpServletRequest request,
                    String detail) {
        String ipAddress = extractClientIp(request);
        String targetResource = request != null
                ? request.getMethod() + " " + request.getRequestURI()
                : "SYSTEM";
        saveLog(eventType, user, roleSnapshot, ipAddress, targetResource, detail);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void saveLog(SecurityEventType eventType,
                        User user,
                        String roleSnapshot,
                        String ipAddress,
                        String targetResource,
                        String detail) {
        try {
            SecurityLog entry = SecurityLog.builder()
                    .eventType(eventType)
                    .user(user)
                    .roleSnapshot(roleSnapshot != null ? roleSnapshot : (user != null ? user.getRole().name() : null))
                    .ipAddress(ipAddress != null && !ipAddress.isBlank() ? truncate(ipAddress, 45) : "0.0.0.0")
                    .targetResource(truncate(targetResource != null ? targetResource : "UNKNOWN", 255))
                    .detail(detail != null ? detail : eventType.name())
                    .createdAt(LocalDateTime.now())
                    .build();
            securityLogRepository.save(entry);
        } catch (Exception ex) {
            log.error("Không thể ghi security_logs [type={}]: {}", eventType, ex.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public Page<SecurityLog> findLogs(SecurityEventType eventType, Pageable pageable) {
        if (eventType != null) {
            return securityLogRepository.findByEventTypeOrderByCreatedAtDesc(eventType, pageable);
        }
        return securityLogRepository.findAll(pageable);
    }

    public static String extractClientIp(HttpServletRequest request) {
        if (request == null) {
            return "0.0.0.0";
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        return request.getRemoteAddr();
    }

    private String truncate(String value, int maxLen) {
        return value.length() <= maxLen ? value : value.substring(0, maxLen);
    }
}
