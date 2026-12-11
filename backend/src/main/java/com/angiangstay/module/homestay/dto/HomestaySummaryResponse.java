package com.angiangstay.module.homestay.dto;

import com.angiangstay.common.enums.ApprovalStatus;
import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.homestay.entity.Homestay;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class HomestaySummaryResponse {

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
    private BigDecimal minBasePrice;
    private Integer maxGuests;
    private Integer totalActiveRooms;
    private Integer availableRoomCount;

    public static HomestaySummaryResponse from(
            Homestay h,
            BigDecimal minBasePrice,
            Integer maxGuests,
            int totalActiveRooms,
            Integer availableRoomCount
    ) {
        return HomestaySummaryResponse.builder()
                .id(h.getId())
                .name(h.getName())
                .slug(h.getSlug())
                .zoneId(h.getZone().getId())
                .zoneCode(h.getZone().getCode())
                .zoneName(h.getZone().getName())
                .hostId(h.getHost().getId())
                .hostName(h.getHost().getFullName())
                .lat(h.getLat())
                .lng(h.getLng())
                .approvalStatus(h.getApprovalStatus())
                .avgRating(h.getAvgRating())
                .reviewCount(h.getReviewCount())
                .minBasePrice(minBasePrice)
                .maxGuests(maxGuests)
                .totalActiveRooms(totalActiveRooms)
                .availableRoomCount(availableRoomCount)
                .build();
    }
}
