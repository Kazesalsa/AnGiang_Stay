package com.angiangstay.module.homestay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;

@Data
public class RoomLockRequest {

    @NotNull(message = "Ngày bắt đầu khóa không được để trống")
    private LocalDate startDate;

    /**
     * Ngày kết thúc (tính bao gồm cả endDate; nếu bỏ trống chỉ khóa duy nhất startDate).
     */
    private LocalDate endDate;

    @NotBlank(message = "Lý do khóa lịch không được để trống")
    @Size(max = 200, message = "Lý do khóa lịch tối đa 200 ký tự")
    private String reason;
}
