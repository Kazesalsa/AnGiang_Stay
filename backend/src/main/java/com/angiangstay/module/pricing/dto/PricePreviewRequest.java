package com.angiangstay.module.pricing.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Data
public class PricePreviewRequest {

    @NotNull(message = "Phòng không được để trống")
    private Long roomId;

    @NotNull(message = "Ngày nhận phòng không được để trống")
    private LocalDate checkIn;

    @NotNull(message = "Ngày trả phòng không được để trống")
    private LocalDate checkOut;

    @Valid
    private List<ExperienceItemRequest> experiences = new ArrayList<>();

    private String voucherCode;

    @Data
    public static class ExperienceItemRequest {
        @NotNull(message = "Trải nghiệm không được để trống")
        private Long experienceId;

        @NotNull(message = "Số lượng vé không được để trống")
        @Min(value = 1, message = "Số lượng vé phải >= 1")
        private Integer quantity;
    }
}
