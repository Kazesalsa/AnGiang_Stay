package com.angiangstay.module.zone.dto;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.zone.entity.Attraction;
import java.math.BigDecimal;

public record AttractionResponse(
    Long id,
    Long zoneId,
    ZoneCode zoneCode,
    String zoneName,
    String name,
    String category,
    BigDecimal lat,
    BigDecimal lng,
    Double distanceKm
) {
    public static AttractionResponse from(Attraction a, Double distanceKm) {
        return new AttractionResponse(
            a.getId(),
            a.getZone().getId(),
            a.getZone().getCode(),
            a.getZone().getName(),
            a.getName(),
            a.getCategory(),
            a.getLat(),
            a.getLng(),
            distanceKm
        );
    }
}
