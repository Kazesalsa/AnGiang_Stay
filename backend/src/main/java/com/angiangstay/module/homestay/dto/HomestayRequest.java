package com.angiangstay.module.homestay.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class HomestayRequest {

    @NotNull(message = "Phân khu không được để trống")
    private Long zoneId;

    @NotBlank(message = "Tên Homestay không được để trống")
    @Size(max = 180, message = "Tên Homestay tối đa 180 ký tự")
    private String name;

    /**
     * Tùy chọn: nếu bỏ trống, hệ thống tự động sinh URL slug chuẩn SEO từ tên Homestay.
     */
    @Size(max = 180, message = "Slug tối đa 180 ký tự")
    private String slug;

    @NotNull(message = "Vĩ độ không được để trống")
    @DecimalMin(value = "-90.0", message = "Vĩ độ phải từ -90 đến 90")
    @DecimalMax(value = "90.0", message = "Vĩ độ phải từ -90 đến 90")
    private BigDecimal lat;

    @NotNull(message = "Kinh độ không được để trống")
    @DecimalMin(value = "-180.0", message = "Kinh độ phải từ -180 đến 180")
    @DecimalMax(value = "180.0", message = "Kinh độ phải từ -180 đến 180")
    private BigDecimal lng;
}
