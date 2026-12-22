package com.angiangstay.common.exception;

import org.springframework.http.HttpStatus;

public class UnauthorizedAccessException extends BusinessException {

    public UnauthorizedAccessException(String msg) {
        super(HttpStatus.FORBIDDEN, "UNAUTHORIZED_ACCESS", msg);
    }
}
