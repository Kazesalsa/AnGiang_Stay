package com.angiangstay.module.auth.controller;

import com.angiangstay.common.enums.Role;
import com.angiangstay.common.enums.SecurityEventType;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.auth.dto.UserProfileResponse;
import com.angiangstay.module.auth.service.AuthService;
import com.angiangstay.module.securitylog.dto.SecurityLogResponse;
import com.angiangstay.module.securitylog.service.SecurityLogService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Admin - Users & Security", description = "Quản trị tài khoản và giám sát nhật ký an toàn (chỉ ADMIN)")
@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminSecurityController {

    private final AuthService authService;
    private final SecurityLogService securityLogService;

    @Operation(summary = "Danh sách tài khoản người dùng (lọc theo role)")
    @GetMapping("/users")
    public ResponseEntity<ApiResponse<PageResponse<UserProfileResponse>>> listUsers(
            @RequestParam(required = false) Role role,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 100), Sort.by(Sort.Direction.DESC, "createdAt"));
        return ResponseEntity.ok(ApiResponse.ok(PageResponse.from(authService.listUsers(role, pageable))));
    }

    @Operation(summary = "Khóa tài khoản và thu hồi ngay toàn bộ JWT cũ (HTTP 401)")
    @PatchMapping("/users/{id}/lock")
    public ResponseEntity<ApiResponse<UserProfileResponse>> lockUser(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails admin
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Đã khóa tài khoản",
                authService.setAccountLocked(id, admin.getId(), true)));
    }

    @Operation(summary = "Mở khóa tài khoản người dùng")
    @PatchMapping("/users/{id}/unlock")
    public ResponseEntity<ApiResponse<UserProfileResponse>> unlockUser(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails admin
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Đã mở khóa tài khoản",
                authService.setAccountLocked(id, admin.getId(), false)));
    }

    @Operation(summary = "Xem nhật ký giám sát an toàn (security_logs)")
    @GetMapping("/security-logs")
    public ResponseEntity<ApiResponse<PageResponse<SecurityLogResponse>>> listSecurityLogs(
            @RequestParam(required = false) SecurityEventType eventType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 100), Sort.by(Sort.Direction.DESC, "createdAt"));
        var logsPage = securityLogService.findLogs(eventType, pageable).map(SecurityLogResponse::from);
        return ResponseEntity.ok(ApiResponse.ok(PageResponse.from(logsPage)));
    }
}
