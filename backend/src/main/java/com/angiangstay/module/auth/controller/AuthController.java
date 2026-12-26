package com.angiangstay.module.auth.controller;

import com.angiangstay.common.enums.Role;
import com.angiangstay.common.response.*;
import com.angiangstay.common.security.*;
import com.angiangstay.module.auth.dto.AuthDtos.*;
import com.angiangstay.module.auth.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final JwtService jwtService;

    @PostMapping("/api/v1/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<AuthResponse> register(
        @Valid @RequestBody RegisterRequest req,
        HttpServletResponse res
    ) {
        AuthResponse a = authService.register(req);
        res.addHeader(HttpHeaders.SET_COOKIE, jwtService.buildAuthCookie(a.accessToken()).toString());
        return ApiResponse.ok("Đăng ký tài khoản thành công", a);
    }

    @PostMapping("/api/v1/auth/login")
    public ApiResponse<AuthResponse> login(
        @Valid @RequestBody LoginRequest req,
        HttpServletRequest httpReq,
        HttpServletResponse res
    ) {
        String ip = httpReq.getHeader("X-Real-IP");
        if (ip == null || ip.isBlank()) {
            String xff = httpReq.getHeader("X-Forwarded-For");
            ip = xff != null && !xff.isBlank() ? xff.split(",")[0].trim() : httpReq.getRemoteAddr();
        }
        AuthResponse a = authService.login(req, ip);
        res.addHeader(HttpHeaders.SET_COOKIE, jwtService.buildAuthCookie(a.accessToken()).toString());
        return ApiResponse.ok("Đăng nhập thành công", a);
    }

    @PostMapping("/api/v1/auth/logout")
    public ApiResponse<Void> logout(@AuthenticationPrincipal CustomUserDetails u, HttpServletResponse res) {
        if (u != null) authService.logout(u.getId());
        res.addHeader(HttpHeaders.SET_COOKIE, jwtService.buildClearAuthCookie().toString());
        return ApiResponse.ok("Đăng xuất thành công", null);
    }

    @GetMapping("/api/v1/auth/me")
    public ApiResponse<UserProfileResponse> me(@AuthenticationPrincipal CustomUserDetails u) {
        return ApiResponse.ok(authService.getProfile(u.getId()));
    }

    @PutMapping("/api/v1/auth/me")
    public ApiResponse<UserProfileResponse> updateMe(
        @AuthenticationPrincipal CustomUserDetails u,
        @Valid @RequestBody UpdateProfileRequest req
    ) {
        return ApiResponse.ok("Cập nhật thông tin tài khoản thành công", authService.updateProfile(u.getId(), req));
    }

    @PutMapping("/api/v1/auth/password")
    public ApiResponse<AuthResponse> changePassword(
        @AuthenticationPrincipal CustomUserDetails u,
        @Valid @RequestBody ChangePasswordRequest req,
        HttpServletResponse res
    ) {
        AuthResponse a = authService.changePassword(u.getId(), req);
        res.addHeader(HttpHeaders.SET_COOKIE, jwtService.buildAuthCookie(a.accessToken()).toString());
        return ApiResponse.ok("Đổi mật khẩu thành công", a);
    }

    @GetMapping("/api/v1/admin/users")
    public ApiResponse<PageResponse<UserProfileResponse>> listUsers(
        @RequestParam(required = false) Role role,
        @RequestParam(required = false) Boolean locked,
        @RequestParam(required = false) String q,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(required = false) Integer limit
    ) {
        return ApiResponse.ok(
            PageResponse.from(
                authService.listUsers(
                    role,
                    locked,
                    q,
                    PageResponse.pageable(
                        page,
                        limit != null ? limit : size,
                        Sort.by(Sort.Direction.DESC, "createdAt")
                    )
                )
            )
        );
    }

    @PatchMapping("/api/v1/admin/users/{id}/lock")
    public ApiResponse<UserProfileResponse> lockUser(
        @PathVariable Long id,
        @AuthenticationPrincipal CustomUserDetails admin,
        @RequestParam(defaultValue = "true") boolean locked
    ) {
        return ApiResponse.ok(
            locked ? "Đã khóa tài khoản" : "Đã mở khóa tài khoản",
            authService.setAccountLocked(id, admin.getId(), locked)
        );
    }
}
