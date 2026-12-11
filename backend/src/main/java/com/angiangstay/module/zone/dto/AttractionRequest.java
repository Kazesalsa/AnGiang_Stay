package com.angiangstay.module.zone.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class AttractionRequest {

    @NotNull(message = "Phân khu không được để trống")
    private Long zoneId;

    @NotBlank(message = "Tên điểm tham quan không được để trống")
    @Size(max = 150, message = "Tên điểm tham quan tối đa 150 ký tự")
    private String name;

    @NotBlank(message = "Danh mục điểm tham quan không được để trống")
    @Size(max = 50, message = "Danh mục tối đa 50 ký tự")
    private String category;

    @NotNull(message = "Vĩ độ không được để trống")
    @DecimalMin(value = "-90.0", message = "Vĩ độ phải từ -90 đến 90")
    @DecimalMax(value = "90.0", message = "Vĩ độ phải từ -90 đến 90")
    private BigDecimal lat;

    @NotNull(message = "Kinh độ không được để trống")
    @DecimalMin(value = "-180.0", message = "Kinh độ phải từ -180 đến 180")
    @DecimalMax(value = "180.0", message = "Kinh độ phải từ -180 đến 180")
    private BigDecimal lng;
}
