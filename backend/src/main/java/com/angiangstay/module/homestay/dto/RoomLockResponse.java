package com.angiangstay.module.homestay.dto;

import com.angiangstay.module.homestay.entity.RoomLock;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoomLockResponse {

    private Long id;
    private Long roomId;
    private String roomCode;
    private LocalDate lockDate;
    private String reason;
    private Long lockedById;
    private String lockedByName;

    public static RoomLockResponse from(RoomLock lock) {
        return RoomLockResponse.builder()
                .id(lock.getId())
                .roomId(lock.getRoom().getId())
                .roomCode(lock.getRoom().getRoomCode())
                .lockDate(lock.getLockDate())
                .reason(lock.getReason())
                .lockedById(lock.getLockedBy().getId())
                .lockedByName(lock.getLockedBy().getFullName())
                .build();
    }
}
