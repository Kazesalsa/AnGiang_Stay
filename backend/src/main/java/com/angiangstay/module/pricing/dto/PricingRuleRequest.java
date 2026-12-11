package com.angiangstay.module.pricing.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
public class PricingRuleRequest {

    /**
     * NULL = áp dụng toàn An Giang; có giá trị = áp dụng riêng 01 phân khu.
     */
    private Long zoneId;

    @NotBlank(message = "Tên quy tắc giá không được để trống")
    @Size(max = 100, message = "Tên quy tắc tối đa 100 ký tự")
    private String ruleName;

    @NotNull(message = "Độ ưu tiên không được để trống")
    @Min(value = 1, message = "Độ ưu tiên từ 1 đến 5")
    @Max(value = 5, message = "Độ ưu tiên từ 1 đến 5")
    private Integer priority;

    @NotNull(message = "Ngày bắt đầu không được để trống")
    private LocalDate startDate;

    @NotNull(message = "Ngày kết thúc không được để trống")
    private LocalDate endDate;

    @NotNull(message = "Hệ số giá không được để trống")
    @DecimalMin(value = "1.00", message = "Hệ số giá phải >= 1.00")
    @DecimalMax(value = "5.00", message = "Hệ số giá tối đa 5.00")
    private BigDecimal multiplier;
}
