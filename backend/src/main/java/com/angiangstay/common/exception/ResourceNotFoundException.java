package com.angiangstay.common.exception;

import org.springframework.http.HttpStatus;

public class ResourceNotFoundException extends BusinessException {

    public ResourceNotFoundException(String msg) {
        super(HttpStatus.NOT_FOUND, "NOT_FOUND", msg);
    }
}
