package com.angiangstay.common.exception;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.analytics.service.SecurityLogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import java.sql.SQLException;
import java.util.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.validation.FieldError;
import org.springframework.web.*;
import org.springframework.web.bind.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@Slf4j
@RestControllerAdvice
@RequiredArgsConstructor
public class GlobalExceptionHandler {

    private final SecurityLogService securityLogService;

    private static ResponseEntity<ApiResponse<Void>> fail(HttpStatus s, String c, String m) {
        return ResponseEntity.status(s).body(ApiResponse.error(c, m));
    }

    private static ResponseEntity<ApiResponse<Map<String, String>>> fieldFail(
        HttpStatus s,
        String c,
        String m,
        Map<String, String> e
    ) {
        return ResponseEntity.status(s).body(ApiResponse.fieldErrors(c, m, e));
    }

    @ExceptionHandler(UnauthorizedAccessException.class)
    public ResponseEntity<ApiResponse<Void>> handleUnauthorizedAccess(
        UnauthorizedAccessException ex,
        HttpServletRequest req
    ) {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        Long uid = null;
        String role = null;
        if (auth != null && auth.getPrincipal() instanceof CustomUserDetails d) {
            uid = d.getId();
            role = d.getRole().name();
        }
        String ip = req.getHeader("X-Real-IP");
        if (ip == null || ip.isBlank()) {
            String xff = req.getHeader("X-Forwarded-For");
            ip = xff != null && !xff.isBlank() ? xff.split(",")[0].trim() : req.getRemoteAddr();
        }
        securityLogService.recordEvent(
            "UNAUTHORIZED_ACCESS",
            uid,
            role,
            ip,
            req.getRequestURI(),
            ex.getMessage()
        );
        return fail(HttpStatus.FORBIDDEN, ex.getErrorCode(), ex.getMessage());
    }

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<? extends ApiResponse<?>> handleBusiness(BusinessException ex) {
        return ex.getField() == null
            ? fail(ex.getStatus(), ex.getErrorCode(), ex.getMessage())
            : fieldFail(
                  ex.getStatus(),
                  ex.getErrorCode(),
                  ex.getMessage(),
                  Map.of(ex.getField(), ex.getMessage())
              );
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Map<String, String>>> handleValidation(
        MethodArgumentNotValidException ex
    ) {
        Map<String, String> err = new LinkedHashMap<>();
        for (FieldError fe : ex.getBindingResult().getFieldErrors()) {
            if ("NotBlank".equals(fe.getCode()) || "NotNull".equals(fe.getCode())) err.put(
                fe.getField(),
                fe.getDefaultMessage()
            );
            else err.putIfAbsent(fe.getField(), fe.getDefaultMessage());
        }
        return fieldFail(
            HttpStatus.BAD_REQUEST,
            "VALIDATION_ERROR",
            err.isEmpty()
                ? "Vui lòng kiểm tra lại các trường thông tin vừa nhập"
                : String.join(" • ", err.values()),
            err
        );
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiResponse<Void>> handleUnreadable(HttpMessageNotReadableException ex) {
        return fail(
            HttpStatus.BAD_REQUEST,
            "INVALID_REQUEST_BODY",
            "Định dạng dữ liệu gửi lên không đúng chuẩn, vui lòng kiểm tra lại"
        );
    }

    @ExceptionHandler({
        MethodArgumentTypeMismatchException.class,
        MissingServletRequestParameterException.class,
        HttpRequestMethodNotSupportedException.class,
        HttpMediaTypeNotSupportedException.class,
        NoResourceFoundException.class,
        ConstraintViolationException.class,
    })
    public ResponseEntity<ApiResponse<Void>> handleClientError(Exception ex) {
        HttpStatus s =
            ex instanceof ErrorResponse er
                ? HttpStatus.valueOf(er.getStatusCode().value())
                : HttpStatus.BAD_REQUEST;
        String m =
            s == HttpStatus.NOT_FOUND
                ? "Không tìm thấy tài nguyên yêu cầu"
                : s == HttpStatus.METHOD_NOT_ALLOWED
                  ? "Phương thức HTTP không được hỗ trợ"
                  : s == HttpStatus.UNSUPPORTED_MEDIA_TYPE
                    ? "Định dạng nội dung không được hỗ trợ"
                    : "Tham số yêu cầu không hợp lệ";
        return fail(s, s.name(), m);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<? extends ApiResponse<?>> handleDataIntegrity(DataIntegrityViolationException ex) {
        String state = null,
            detail = String.valueOf(ex.getMostSpecificCause().getMessage());
        for (Throwable t = ex; t != null && state == null; t = t.getCause()) if (
            t instanceof SQLException sql
        ) state = sql.getSQLState();
        if ("23P01".equals(state)) return fail(
            HttpStatus.CONFLICT,
            "BOOKING_CONFLICT",
            "Phòng đã có lịch đặt hoặc bị khóa trong khoảng ngày này"
        );
        if ("23505".equals(state)) {
            if (detail.contains("users_phone")) return fieldFail(
                HttpStatus.CONFLICT,
                "PHONE_ALREADY_EXISTS",
                "Số điện thoại đã được sử dụng",
                Map.of("phone", "Số điện thoại đã được sử dụng")
            );
            if (detail.contains("users_email")) return fieldFail(
                HttpStatus.CONFLICT,
                "EMAIL_ALREADY_EXISTS",
                "Email đã được sử dụng",
                Map.of("email", "Email đã được sử dụng")
            );
            return fail(HttpStatus.CONFLICT, "DUPLICATE_RESOURCE", "Dữ liệu đã tồn tại trong hệ thống");
        }
        log.warn("Data integrity violation [sqlState={}]: {}", state, detail);
        return fail(HttpStatus.BAD_REQUEST, "DATA_INTEGRITY_ERROR", "Dữ liệu vi phạm ràng buộc hệ thống");
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiResponse<Void>> handleAccessDenied(AccessDeniedException ex) {
        return fail(HttpStatus.FORBIDDEN, "ACCESS_DENIED", "Bạn không có quyền thực hiện thao tác này");
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleGeneral(Exception ex) {
        log.error("Unhandled exception", ex);
        return fail(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Lỗi hệ thống, vui lòng thử lại sau");
    }
}
