package com.angiangstay.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Ném ra khi vi phạm quyền sở hữu (Ownership / IDOR) hoặc vượt quyền RBAC (HTTP 403).
 */
public class UnauthorizedAccessException extends BusinessException {

    public UnauthorizedAccessException(String message) {
        super(HttpStatus.FORBIDDEN, "UNAUTHORIZED_ACCESS", message);
    }
}
