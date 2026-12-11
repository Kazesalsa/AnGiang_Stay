package com.angiangstay.module.homestay.dto;

import com.angiangstay.module.homestay.entity.Room;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoomResponse {

    private Long id;
    private Long roomTypeId;
    private String roomTypeName;
    private String roomCode;
    private Boolean isActive;
    private Boolean available;
    private LocalDateTime createdAt;

    public static RoomResponse from(Room room, Boolean available) {
        return RoomResponse.builder()
                .id(room.getId())
                .roomTypeId(room.getRoomType().getId())
                .roomTypeName(room.getRoomType().getName())
                .roomCode(room.getRoomCode())
                .isActive(room.getIsActive())
                .available(available)
                .createdAt(room.getCreatedAt())
                .build();
    }
}
