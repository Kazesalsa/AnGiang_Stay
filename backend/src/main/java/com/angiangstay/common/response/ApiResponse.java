package com.angiangstay.common.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.LocalDateTime;
import java.util.Map;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiResponse<T>(
    boolean success,
    String message,
    String errorCode,
    T data,
    Map<String, String> errors,
    LocalDateTime timestamp
) {
    public static <T> ApiResponse<T> ok(T data) {
        return ok("Thành công", data);
    }

    public static <T> ApiResponse<T> ok(String msg, T data) {
        return new ApiResponse<>(true, msg, null, data, null, LocalDateTime.now());
    }

    public static <T> ApiResponse<T> error(String code, String msg) {
        return new ApiResponse<>(false, msg, code, null, null, LocalDateTime.now());
    }

    public static ApiResponse<Map<String, String>> fieldErrors(
        String code,
        String msg,
        Map<String, String> err
    ) {
        return new ApiResponse<>(false, msg, code, err, err, LocalDateTime.now());
    }
}
