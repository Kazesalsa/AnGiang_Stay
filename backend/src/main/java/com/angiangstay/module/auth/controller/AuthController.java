package com.angiangstay.module.auth.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.common.security.JwtService;
import com.angiangstay.module.auth.dto.*;
import com.angiangstay.module.auth.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Authentication", description = "Đăng ký, đăng nhập JWT Cookie, quản lý tài khoản cá nhân")
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final JwtService jwtService;

    @Operation(summary = "Đăng ký tài khoản CUSTOMER hoặc HOST")
    @PostMapping("/register")
    public ResponseEntity<ApiResponse<AuthResponse>> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        AuthResponse auth = authService.register(request, httpRequest);
        httpResponse.addHeader(HttpHeaders.SET_COOKIE, jwtService.buildAuthCookie(auth.getAccessToken()).toString());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Đăng ký tài khoản thành công", auth));
    }

    @Operation(summary = "Đăng nhập (cấp JWT qua HttpOnly Cookie và Bearer token)")
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        AuthResponse auth = authService.login(request, httpRequest);
        httpResponse.addHeader(HttpHeaders.SET_COOKIE, jwtService.buildAuthCookie(auth.getAccessToken()).toString());
        return ResponseEntity.ok(ApiResponse.ok("Đăng nhập thành công", auth));
    }

    @Operation(summary = "Đăng xuất (xóa HttpOnly Cookie và vô hiệu hóa phiên hiện tại)")
    @PostMapping("/logout")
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

    @Operation(summary = "Lấy thông tin tài khoản đang đăng nhập")
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileResponse>> me(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(ApiResponse.ok(authService.getProfile(currentUser.getId())));
    }

    @Operation(summary = "Cập nhật thông tin cá nhân")
    @PutMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileResponse>> updateProfile(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật hồ sơ thành công",
                authService.updateProfile(currentUser.getId(), request)));
    }

    @Operation(summary = "Đổi mật khẩu (tự động thu hồi toàn bộ phiên cũ)")
    @PutMapping("/change-password")
    public ResponseEntity<ApiResponse<AuthResponse>> changePassword(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @Valid @RequestBody ChangePasswordRequest request,
            HttpServletResponse httpResponse
    ) {
        AuthResponse auth = authService.changePassword(currentUser.getId(), request);
        httpResponse.addHeader(HttpHeaders.SET_COOKIE, jwtService.buildAuthCookie(auth.getAccessToken()).toString());
        return ResponseEntity.ok(ApiResponse.ok("Đổi mật khẩu thành công", auth));
    }
}
