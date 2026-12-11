package com.angiangstay.module.zone.dto;

import com.angiangstay.common.enums.ZoneCode;
import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class ZoneRequest {

    @NotNull(message = "Mã phân khu không được để trống")
    private ZoneCode code;

    @NotBlank(message = "Tên phân khu không được để trống")
    @Size(max = 100, message = "Tên phân khu tối đa 100 ký tự")
    private String name;

    @NotNull(message = "Vĩ độ trung tâm không được để trống")
    @DecimalMin(value = "-90.0", message = "Vĩ độ phải từ -90 đến 90")
    @DecimalMax(value = "90.0", message = "Vĩ độ phải từ -90 đến 90")
    private BigDecimal centerLat;

    @NotNull(message = "Kinh độ trung tâm không được để trống")
    @DecimalMin(value = "-180.0", message = "Kinh độ phải từ -180 đến 180")
    @DecimalMax(value = "180.0", message = "Kinh độ phải từ -180 đến 180")
    private BigDecimal centerLng;
}
