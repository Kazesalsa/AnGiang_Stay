package com.angiangstay.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Ném ra khi phòng đã có người giữ chỗ / đặt / bị khóa lịch trong khoảng ngày chọn (HTTP 409).
 */
public class BookingConflictException extends BusinessException {

    public BookingConflictException(String message) {
        super(HttpStatus.CONFLICT, "BOOKING_CONFLICT", message);
    }
}
