package com.angiangstay.common.exception;

import org.springframework.http.HttpStatus;

public class BookingConflictException extends BusinessException {

    public BookingConflictException(String msg) {
        super(HttpStatus.CONFLICT, "BOOKING_CONFLICT", msg);
    }
}
