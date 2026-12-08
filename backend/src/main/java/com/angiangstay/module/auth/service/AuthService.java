package com.angiangstay.module.auth.service;

import com.angiangstay.common.enums.Role;
import com.angiangstay.common.enums.SecurityEventType;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.security.JwtService;
import com.angiangstay.common.util.InputSanitizer;
import com.angiangstay.module.auth.dto.*;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.repository.UserRepository;
import com.angiangstay.module.securitylog.service.SecurityLogService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final SecurityLogService securityLogService;

    @Value("${app.security.max-failed-login:5}")
    private int maxFailedLogin;

    @Value("${app.security.lock-duration-minutes:15}")
    private int lockDurationMinutes;

    @Transactional
    public AuthResponse register(RegisterRequest request, HttpServletRequest httpRequest) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new BusinessException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "Email đã được sử dụng");
        }

        Role targetRole = request.getRole() != null ? request.getRole() : Role.CUSTOMER;
        if (targetRole == Role.ADMIN) {
            securityLogService.log(
                    SecurityEventType.UNAUTHORIZED_ACCESS,
                    null,
                    "GUEST",
                    httpRequest,
                    "Cố gắng tự đăng ký tài khoản với vai trò ADMIN cho email=" + normalizedEmail
            );
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN_ROLE", "Không được phép tự đăng ký vai trò ADMIN");
        }

        User user = User.builder()
                .email(normalizedEmail)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .fullName(InputSanitizer.sanitizePlainText(request.getFullName()))
                .phone(request.getPhone().trim())
                .role(targetRole)
                .tokenVersion(1)
                .isLocked(false)
                .failedLoginCount(0)
                .build();

        user = userRepository.save(user);
        return buildAuthResponse(user);
    }

    /**
     * Dùng noRollbackFor = BusinessException.class để đảm bảo bộ đếm failedLoginCount
     * và lockedUntil vẫn được lưu xuống DB khi đăng nhập sai mật khẩu.
     */
    @Transactional(noRollbackFor = BusinessException.class)
    public AuthResponse login(LoginRequest request, HttpServletRequest httpRequest) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail).orElse(null);

        if (user == null) {
            securityLogService.log(
                    SecurityEventType.BRUTE_FORCE,
                    null,
                    "GUEST",
                    httpRequest,
                    "Đăng nhập thất bại với email không tồn tại: " + normalizedEmail
            );
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Email hoặc mật khẩu không chính xác");
        }

        if (Boolean.TRUE.equals(user.getIsLocked())) {
            throw new BusinessException(HttpStatus.LOCKED, "ACCOUNT_LOCKED", "Tài khoản đã bị quản trị viên khóa");
        }

        LocalDateTime now = LocalDateTime.now();
        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(now)) {
            throw new BusinessException(HttpStatus.LOCKED, "ACCOUNT_TEMP_LOCKED",
                    "Tài khoản đang tạm khóa do đăng nhập sai nhiều lần, vui lòng thử lại sau");
        }

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            int attempts = user.getFailedLoginCount() + 1;
            user.setFailedLoginCount(attempts);

            if (attempts >= maxFailedLogin) {
                user.setLockedUntil(now.plusMinutes(lockDurationMinutes));
                user.setFailedLoginCount(0);
                userRepository.save(user);
                securityLogService.log(
                        SecurityEventType.BRUTE_FORCE,
                        user,
                        user.getRole().name(),
                        httpRequest,
                        "Khóa tạm thời " + lockDurationMinutes + " phút sau " + maxFailedLogin + " lần đăng nhập sai liên tiếp"
                );
                throw new BusinessException(HttpStatus.LOCKED, "ACCOUNT_TEMP_LOCKED",
                        "Bạn đã nhập sai quá " + maxFailedLogin + " lần. Tài khoản tạm khóa " + lockDurationMinutes + " phút");
            }

            userRepository.save(user);
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Email hoặc mật khẩu không chính xác");
        }

        if (user.getFailedLoginCount() > 0 || user.getLockedUntil() != null) {
            user.setFailedLoginCount(0);
            user.setLockedUntil(null);
            userRepository.save(user);
        }

        return buildAuthResponse(user);
    }

    @Transactional
    public void logout(Long userId) {
        if (userId == null) {
            return;
        }
        userRepository.findById(userId).ifPresent(user -> {
            user.setTokenVersion(user.getTokenVersion() + 1);
            userRepository.save(user);
        });
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(Long userId) {
        return UserProfileResponse.from(findUserOrThrow(userId));
    }

    @Transactional
    public UserProfileResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = findUserOrThrow(userId);
        user.setFullName(InputSanitizer.sanitizePlainText(request.getFullName()));
        user.setPhone(request.getPhone().trim());
        return UserProfileResponse.from(userRepository.save(user));
    }

    @Transactional
    public AuthResponse changePassword(Long userId, ChangePasswordRequest request) {
        User user = findUserOrThrow(userId);
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "WRONG_PASSWORD", "Mật khẩu hiện tại không đúng");
        }
        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        // Tăng tokenVersion để vô hiệu hóa toàn bộ phiên đăng nhập cũ trên các thiết bị khác
        user.setTokenVersion(user.getTokenVersion() + 1);
        userRepository.save(user);
        return buildAuthResponse(user);
    }

    @Transactional(readOnly = true)
    public Page<UserProfileResponse> listUsers(Role role, Pageable pageable) {
        Page<User> page = role != null
                ? userRepository.findByRole(role, pageable)
                : userRepository.findAll(pageable);
        return page.map(UserProfileResponse::from);
    }

    @Transactional
    public UserProfileResponse setAccountLocked(Long targetUserId, Long adminId, boolean locked) {
        if (locked && targetUserId.equals(adminId)) {
            throw new BusinessException("CANNOT_LOCK_SELF", "Không thể tự khóa tài khoản quản trị của chính mình");
        }
        User target = findUserOrThrow(targetUserId);
        target.setIsLocked(locked);
        if (locked) {
            // Tăng token_version ngay lập tức để middleware từ chối mọi JWT cũ (HTTP 401)
            target.setTokenVersion(target.getTokenVersion() + 1);
        } else {
            target.setFailedLoginCount(0);
            target.setLockedUntil(null);
        }
        return UserProfileResponse.from(userRepository.save(target));
    }

    private User findUserOrThrow(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng id=" + userId));
    }

    private AuthResponse buildAuthResponse(User user) {
        String token = jwtService.generateToken(user);
        return AuthResponse.builder()
                .user(UserProfileResponse.from(user))
                .accessToken(token)
                .expiresInMs(jwtService.getExpirationMs())
                .build();
    }
}
