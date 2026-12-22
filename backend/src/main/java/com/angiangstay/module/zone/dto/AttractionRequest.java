package com.angiangstay.module.zone.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record AttractionRequest(
    @NotNull(message = "Phân khu không được để trống") Long zoneId,
    @NotBlank(message = "Tên điểm tham quan không được để trống")
    @Size(max = 150, message = "Tên điểm tham quan tối đa 150 ký tự")
    String name,
    @NotBlank(message = "Danh mục điểm tham quan không được để trống")
    @Size(max = 50, message = "Danh mục tối đa 50 ký tự")
    String category,
    @NotNull(message = "Vĩ độ không được để trống")
    @DecimalMin(value = "-90.0", message = "Vĩ độ phải từ -90 đến 90")
    @DecimalMax(value = "90.0", message = "Vĩ độ phải từ -90 đến 90")
    BigDecimal lat,
    @NotNull(message = "Kinh độ không được để trống")
    @DecimalMin(value = "-180.0", message = "Kinh độ phải từ -180 đến 180")
    @DecimalMax(value = "180.0", message = "Kinh độ phải từ -180 đến 180")
    BigDecimal lng
) {}
