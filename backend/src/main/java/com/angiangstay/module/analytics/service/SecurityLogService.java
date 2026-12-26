package com.angiangstay.module.analytics.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class SecurityLogService {

    private final NamedParameterJdbcTemplate jdbc;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordEvent(
        String eventType,
        Long userId,
        String roleSnapshot,
        String ipAddress,
        String targetResource,
        String detail
    ) {
        try {
            String safeIp = ipAddress == null || ipAddress.isBlank() ? "unknown" : ipAddress.trim();
            if (safeIp.length() > 45) safeIp = safeIp.substring(0, 45);
            String safeTarget =
                targetResource == null || targetResource.isBlank() ? "/unknown" : targetResource.trim();
            if (safeTarget.length() > 255) safeTarget = safeTarget.substring(0, 255);
            jdbc.update(
                """
                INSERT INTO security_logs (event_type, user_id, role_snapshot, ip_address, target_resource, detail, created_at)
                VALUES (CAST(:eventType AS security_event_type), :userId, :roleSnapshot, :ipAddress, :targetResource, :detail, NOW())
                """,
                new MapSqlParameterSource()
                    .addValue("eventType", eventType)
                    .addValue("userId", userId)
                    .addValue("roleSnapshot", roleSnapshot)
                    .addValue("ipAddress", safeIp)
                    .addValue("targetResource", safeTarget)
                    .addValue("detail", detail == null ? "" : detail)
            );
        } catch (Exception ex) {
            log.warn("Không thể ghi security_logs [eventType={}]: {}", eventType, ex.getMessage());
        }
    }
}
