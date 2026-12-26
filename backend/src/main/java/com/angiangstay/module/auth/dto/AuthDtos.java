package com.angiangstay.module.auth.dto;

import com.angiangstay.common.enums.Role;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.service.AuthService;
import jakarta.validation.constraints.*;
import java.time.LocalDateTime;
import java.util.Locale;

public final class AuthDtos {

    private AuthDtos() {}

    public record AuthResponse(UserProfileResponse user, String accessToken, long expiresInMs) {}

    public record LoginRequest(
        @NotBlank(message = "Vui lòng nhập địa chỉ Email")
        @Email(message = "Email không đúng định dạng (ví dụ: ten@gmail.com)")
        String email,
        @NotBlank(message = "Vui lòng nhập mật khẩu") String password
    ) {}

    /** Role chỉ cho phép CUSTOMER hoặc HOST (phục vụ /register?role=HOST; Homestay tạo mới luôn chờ ADMIN duyệt). */
    public record RegisterRequest(
        @NotBlank(message = "Vui lòng nhập địa chỉ Email")
        @Email(message = "Email không đúng định dạng (ví dụ: ten@gmail.com)")
        @Size(max = 150, message = "Email không được vượt quá 150 ký tự")
        String email,
        @NotBlank(message = "Vui lòng nhập mật khẩu")
        @Size(min = 8, max = 72, message = "Mật khẩu phải từ 8 đến 72 ký tự")
        String password,
        @NotBlank(message = "Vui lòng nhập họ và tên")
        @Size(min = 2, max = 150, message = "Họ và tên phải từ 2 đến 150 ký tự")
        String fullName,
        @NotBlank(message = "Vui lòng nhập số điện thoại")
        @Pattern(
            regexp = AuthService.VN_PHONE_REGEX,
            message = "Số điện thoại Việt Nam không hợp lệ (10 số đầu 03/05/07/08/09 hoặc 02x, ví dụ: 0901234567 hoặc +84901234567)"
        )
        String phone,
        Role role
    ) {
        public RegisterRequest {
            email = email == null ? null : email.trim().toLowerCase(Locale.ROOT);
            fullName = fullName == null ? null : fullName.trim().replaceAll("\\s+", " ");
            phone = phone == null ? null : AuthService.normalizePhone(phone.trim());
        }
    }

    public record UpdateProfileRequest(
        @NotBlank(message = "Vui lòng nhập họ và tên")
        @Size(min = 2, max = 150, message = "Họ và tên phải từ 2 đến 150 ký tự")
        String fullName,
        @NotBlank(message = "Vui lòng nhập số điện thoại")
        @Pattern(
            regexp = AuthService.VN_PHONE_REGEX,
            message = "Số điện thoại Việt Nam không hợp lệ (10 số đầu 03/05/07/08/09 hoặc 02x, ví dụ: 0901234567)"
        )
        String phone
    ) {
        public UpdateProfileRequest {
            fullName = fullName == null ? null : fullName.trim().replaceAll("\\s+", " ");
            phone = phone == null ? null : AuthService.normalizePhone(phone.trim());
        }
    }

    public record ChangePasswordRequest(
        @NotBlank(message = "Vui lòng nhập mật khẩu hiện tại") String currentPassword,
        @NotBlank(message = "Vui lòng nhập mật khẩu mới")
        @Size(min = 8, max = 72, message = "Mật khẩu mới phải từ 8 đến 72 ký tự")
        String newPassword
    ) {}

    public record UserProfileResponse(
        Long id,
        String email,
        String fullName,
        String phone,
        Role role,
        Boolean isLocked,
        LocalDateTime lockedUntil,
        LocalDateTime createdAt
    ) {
        public static UserProfileResponse from(User u) {
            return new UserProfileResponse(
                u.getId(),
                u.getEmail(),
                u.getFullName(),
                u.getPhone(),
                u.getRole(),
                u.getIsLocked(),
                u.getLockedUntil(),
                u.getCreatedAt()
            );
        }
    }
}
