package com.angiangstay.module.securitylog.dto;

import com.angiangstay.common.enums.SecurityEventType;
import com.angiangstay.module.securitylog.entity.SecurityLog;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SecurityLogResponse {

    private Long id;
    private SecurityEventType eventType;
    private Long userId;
    private String roleSnapshot;
    private String ipAddress;
    private String targetResource;
    private String detail;
    private LocalDateTime createdAt;

    public static SecurityLogResponse from(SecurityLog log) {
        return SecurityLogResponse.builder()
                .id(log.getId())
                .eventType(log.getEventType())
                .userId(log.getUser() != null ? log.getUser().getId() : null)
                .roleSnapshot(log.getRoleSnapshot())
                .ipAddress(log.getIpAddress())
                .targetResource(log.getTargetResource())
                .detail(log.getDetail())
                .createdAt(log.getCreatedAt())
                .build();
    }
}
