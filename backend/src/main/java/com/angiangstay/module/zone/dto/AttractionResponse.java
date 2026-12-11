package com.angiangstay.module.zone.dto;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.zone.entity.Attraction;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AttractionResponse {

    private Long id;
    private Long zoneId;
    private ZoneCode zoneCode;
    private String zoneName;
    private String name;
    private String category;
    private BigDecimal lat;
    private BigDecimal lng;
    private Double distanceKm;

    public static AttractionResponse from(Attraction attraction, Double distanceKm) {
        return AttractionResponse.builder()
                .id(attraction.getId())
                .zoneId(attraction.getZone().getId())
                .zoneCode(attraction.getZone().getCode())
                .zoneName(attraction.getZone().getName())
                .name(attraction.getName())
                .category(attraction.getCategory())
                .lat(attraction.getLat())
                .lng(attraction.getLng())
                .distanceKm(distanceKm)
                .build();
    }
}
