package com.angiangstay.module.review.dto;

import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class CreateReviewRequest {

    @NotNull(message = "Mã đơn đặt phòng (bookingId) không được để trống")
    private Long bookingId;

    @NotNull(message = "Điểm đánh giá (rating) không được để trống")
    @Min(value = 1, message = "Điểm đánh giá tối thiểu là 1 sao")
    @Max(value = 5, message = "Điểm đánh giá tối đa là 5 sao")
    private Short rating;

    @NotBlank(message = "Nội dung nhận xét không được để trống")
    @Size(max = 2000, message = "Nội dung nhận xét tối đa 2000 ký tự")
    private String comment;
}
