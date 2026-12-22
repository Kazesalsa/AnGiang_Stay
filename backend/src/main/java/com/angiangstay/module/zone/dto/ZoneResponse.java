package com.angiangstay.module.zone.dto;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.zone.entity.Zone;
import java.math.BigDecimal;

public record ZoneResponse(Long id, ZoneCode code, String name, BigDecimal centerLat, BigDecimal centerLng) {
    public static ZoneResponse from(Zone z) {
        return new ZoneResponse(z.getId(), z.getCode(), z.getName(), z.getCenterLat(), z.getCenterLng());
    }
}
