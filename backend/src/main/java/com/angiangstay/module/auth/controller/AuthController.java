package com.angiangstay.module.auth.controller;

import com.angiangstay.common.enums.Role;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.common.security.JwtService;
import com.angiangstay.module.auth.dto.*;
import com.angiangstay.module.auth.service.AuthService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final JwtService jwtService;

    @PostMapping("/api/v1/auth/register")
    public ResponseEntity<ApiResponse<AuthResponse>> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletResponse httpResponse
    ) {
        AuthResponse auth = authService.register(request);
        httpResponse.addHeader(HttpHeaders.SET_COOKIE, jwtService.buildAuthCookie(auth.getAccessToken()).toString());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Đăng ký tài khoản thành công", auth));
    }

    @PostMapping("/api/v1/auth/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletResponse httpResponse
    ) {
        AuthResponse auth = authService.login(request);
        httpResponse.addHeader(HttpHeaders.SET_COOKIE, jwtService.buildAuthCookie(auth.getAccessToken()).toString());
        return ResponseEntity.ok(ApiResponse.ok("Đăng nhập thành công", auth));
    }

    @PostMapping("/api/v1/auth/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            HttpServletResponse httpResponse
    ) {
        if (currentUser != null) {
            authService.logout(currentUser.getId());
        }
        httpResponse.addHeader(HttpHeaders.SET_COOKIE, jwtService.buildClearAuthCookie().toString());
        return ResponseEntity.ok(ApiResponse.ok("Đăng xuất thành công", null));
    }

    @GetMapping("/api/v1/auth/me")
    public ResponseEntity<ApiResponse<UserProfileResponse>> me(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(ApiResponse.ok(authService.getProfile(currentUser.getId())));
    }

    @GetMapping("/api/v1/admin/users")
    public ResponseEntity<ApiResponse<PageResponse<UserProfileResponse>>> listUsers(
            @RequestParam(required = false) Role role,
            @RequestParam(required = false) Boolean locked,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) Integer limit
    ) {
        int pageSize = Math.max(1, Math.min(limit != null ? limit : size, 100));
        Pageable pageable = PageRequest.of(Math.max(0, page), pageSize, Sort.by(Sort.Direction.DESC, "createdAt"));
        return ResponseEntity.ok(ApiResponse.ok(PageResponse.from(authService.listUsers(role, locked, q, pageable))));
    }

    @PatchMapping("/api/v1/admin/users/{id}/lock")
    public ResponseEntity<ApiResponse<UserProfileResponse>> lockUser(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails admin,
            @RequestParam(defaultValue = "true") boolean locked
    ) {
        String msg = locked ? "Đã khóa tài khoản" : "Đã mở khóa tài khoản";
        return ResponseEntity.ok(ApiResponse.ok(msg, authService.setAccountLocked(id, admin.getId(), locked)));
    }
}
