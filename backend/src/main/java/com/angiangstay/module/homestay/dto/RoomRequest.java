package com.angiangstay.module.homestay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RoomRequest {

    @NotBlank(message = "Mã phòng không được để trống")
    @Size(max = 30, message = "Mã phòng tối đa 30 ký tự")
    private String roomCode;

    private Boolean isActive = true;
}
