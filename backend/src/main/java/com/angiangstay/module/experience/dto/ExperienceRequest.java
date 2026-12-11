package com.angiangstay.module.experience.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class ExperienceRequest {

    @NotNull(message = "Phân khu không được để trống")
    private Long zoneId;

    @NotBlank(message = "Tên trải nghiệm không được để trống")
    @Size(max = 180, message = "Tên trải nghiệm tối đa 180 ký tự")
    private String name;

    @NotNull(message = "Giá trải nghiệm không được để trống")
    @DecimalMin(value = "0.00", message = "Giá trải nghiệm phải >= 0")
    private BigDecimal price;

    @NotBlank(message = "Tên đối tác địa phương không được để trống")
    @Size(max = 150, message = "Tên đối tác tối đa 150 ký tự")
    private String partnerName;

    @NotNull(message = "Tỷ lệ biên lợi nhuận không được để trống")
    @DecimalMin(value = "0.00", message = "Biên lợi nhuận phải từ 0.00 đến 1.00")
    @DecimalMax(value = "1.00", message = "Biên lợi nhuận phải từ 0.00 đến 1.00")
    private BigDecimal marginRate;

    private Boolean isActive = true;
}
