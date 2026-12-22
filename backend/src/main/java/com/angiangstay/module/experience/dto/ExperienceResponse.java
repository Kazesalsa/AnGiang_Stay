package com.angiangstay.module.experience.dto;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.experience.entity.Experience;
import java.math.BigDecimal;

public record ExperienceResponse(
    Long id,
    Long zoneId,
    ZoneCode zoneCode,
    String zoneName,
    String name,
    BigDecimal price,
    String partnerName,
    BigDecimal marginRate,
    Boolean isActive
) {
    public static ExperienceResponse from(Experience e, boolean admin) {
        return new ExperienceResponse(
            e.getId(),
            e.getZone().getId(),
            e.getZone().getCode(),
            e.getZone().getName(),
            e.getName(),
            e.getPrice(),
            e.getPartnerName(),
            admin ? e.getMarginRate() : null,
            e.getIsActive()
        );
    }
}
