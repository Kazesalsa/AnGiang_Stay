package com.angiangstay.module.homestay.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class RoomTypeRequest {

    @NotBlank(message = "Tên hạng phòng không được để trống")
    @Size(max = 120, message = "Tên hạng phòng tối đa 120 ký tự")
    private String name;

    @NotNull(message = "Giá gốc mỗi đêm không được để trống")
    @DecimalMin(value = "1000.00", message = "Giá gốc phải lớn hơn hoặc bằng 1.000 VNĐ")
    private BigDecimal basePrice;

    @NotNull(message = "Số khách tối đa không được để trống")
    @Min(value = 1, message = "Số khách tối đa phải >= 1")
    @Max(value = 30, message = "Số khách tối đa phải <= 30")
    private Integer maxGuests;

    @Size(max = 2000, message = "Mô tả tiện nghi tối đa 2000 ký tự")
    private String amenities;
}
