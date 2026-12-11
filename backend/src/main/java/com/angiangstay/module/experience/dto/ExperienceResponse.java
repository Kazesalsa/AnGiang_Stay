package com.angiangstay.module.experience.dto;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.experience.entity.Experience;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ExperienceResponse {

    private Long id;
    private Long zoneId;
    private ZoneCode zoneCode;
    private String zoneName;
    private String name;
    private BigDecimal price;
    private String partnerName;
    private BigDecimal marginRate;
    private Boolean isActive;

    public static ExperienceResponse fromPublic(Experience exp) {
        return ExperienceResponse.builder()
                .id(exp.getId())
                .zoneId(exp.getZone().getId())
                .zoneCode(exp.getZone().getCode())
                .zoneName(exp.getZone().getName())
                .name(exp.getName())
                .price(exp.getPrice())
                .partnerName(exp.getPartnerName())
                .isActive(exp.getIsActive())
                .build();
    }

    public static ExperienceResponse fromAdmin(Experience exp) {
        ExperienceResponse res = fromPublic(exp);
        res.setMarginRate(exp.getMarginRate());
        return res;
    }
}
