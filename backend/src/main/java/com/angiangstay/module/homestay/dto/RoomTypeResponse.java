package com.angiangstay.module.homestay.dto;

import com.angiangstay.module.homestay.entity.RoomType;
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
public class RoomTypeResponse {

    private Long id;
    private Long homestayId;
    private String name;
    private BigDecimal basePrice;
    private Integer maxGuests;
    private String amenities;
    private List<RoomResponse> rooms;

    public static RoomTypeResponse from(RoomType roomType, List<RoomResponse> rooms) {
        return RoomTypeResponse.builder()
                .id(roomType.getId())
                .homestayId(roomType.getHomestay().getId())
                .name(roomType.getName())
                .basePrice(roomType.getBasePrice())
                .maxGuests(roomType.getMaxGuests())
                .amenities(roomType.getAmenities())
                .rooms(rooms)
                .build();
    }
}
