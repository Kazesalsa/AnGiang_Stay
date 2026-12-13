package com.angiangstay.module.marketing.dto;

import com.angiangstay.common.enums.DiscountType;
import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
public class VoucherRequest {

    @NotBlank(message = "Mã Voucher không được để trống")
    @Size(max = 40, message = "Mã Voucher tối đa 40 ký tự")
    private String code;

    @NotNull(message = "Loại giảm giá (PERCENT/FIXED) không được để trống")
    private DiscountType discountType;

    @NotNull(message = "Giá trị giảm không được để trống")
    @DecimalMin(value = "0.01", message = "Giá trị giảm phải lớn hơn 0")
    private BigDecimal discountValue;

    @DecimalMin(value = "0", message = "Giá trị đơn tối thiểu không được âm")
    private BigDecimal minOrder = BigDecimal.ZERO;

    @NotNull(message = "Giới hạn lượt sử dụng không được để trống")
    @Min(value = 1, message = "Giới hạn lượt sử dụng tối thiểu là 1")
    private Integer usageLimit;

    @NotNull(message = "Thời điểm bắt đầu hiệu lực không được để trống")
    private LocalDateTime validFrom;

    @NotNull(message = "Thời điểm kết thúc hiệu lực không được để trống")
    private LocalDateTime validTo;
}
