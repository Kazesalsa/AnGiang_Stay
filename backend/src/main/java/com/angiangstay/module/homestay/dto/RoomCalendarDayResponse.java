package com.angiangstay.module.homestay.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class RoomCalendarDayResponse {

    private LocalDate date;
    /**
     * AVAILABLE | PENDING_HOLD | BOOKED | LOCKED
     */
    private String status;
    private String bookingCode;
    private String lockReason;
}
