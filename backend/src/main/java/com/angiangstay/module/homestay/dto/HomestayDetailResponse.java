package com.angiangstay.module.homestay.dto;

import com.angiangstay.common.enums.ApprovalStatus;
import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.experience.dto.ExperienceResponse;
import com.angiangstay.module.zone.dto.AttractionResponse;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class HomestayDetailResponse {

    private Long id;
    private String name;
    private String slug;
    private Long zoneId;
    private ZoneCode zoneCode;
    private String zoneName;
    private Long hostId;
    private String hostName;
    private BigDecimal lat;
    private BigDecimal lng;
    private ApprovalStatus approvalStatus;
    private BigDecimal avgRating;
    private Integer reviewCount;
    private List<RoomTypeResponse> roomTypes;
    private List<AttractionResponse> nearbyAttractions;
    private List<ExperienceResponse> nearbyExperiences;
}
