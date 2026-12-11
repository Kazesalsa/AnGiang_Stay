package com.angiangstay.module.booking.dto;

import com.angiangstay.common.enums.DeviceType;
import com.angiangstay.module.pricing.dto.PricePreviewRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Data
public class CreateBookingRequest {

    @NotNull(message = "Phòng không được để trống")
    private Long roomId;

    @NotNull(message = "Ngày nhận phòng không được để trống")
    private LocalDate checkIn;

    @NotNull(message = "Ngày trả phòng không được để trống")
    private LocalDate checkOut;

    @NotNull(message = "Số lượng khách không được để trống")
    @Min(value = 1, message = "Số khách tối thiểu là 1")
    private Integer guests;

    @Valid
    private List<PricePreviewRequest.ExperienceItemRequest> experiences = new ArrayList<>();

    private String voucherCode;
    private String affiliateCode;

    // Thuộc tính Tracking hành vi & UTM (gắn last-touch attribution)
    private String sessionId;
    private String utmSource;
    private String utmCampaign;
    private DeviceType deviceType;
}
