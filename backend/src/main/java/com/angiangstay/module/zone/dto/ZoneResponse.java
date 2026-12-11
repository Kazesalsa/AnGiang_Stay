package com.angiangstay.module.zone.dto;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.zone.entity.Zone;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ZoneResponse {

    private Long id;
    private ZoneCode code;
    private String name;
    private BigDecimal centerLat;
    private BigDecimal centerLng;

    public static ZoneResponse from(Zone zone) {
        return ZoneResponse.builder()
                .id(zone.getId())
                .code(zone.getCode())
                .name(zone.getName())
                .centerLat(zone.getCenterLat())
                .centerLng(zone.getCenterLng())
                .build();
    }
}
