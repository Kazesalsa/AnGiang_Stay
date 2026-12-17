package com.angiangstay.module.auth.service;

import com.angiangstay.common.enums.Role;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.security.JwtService;
import com.angiangstay.module.auth.dto.*;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new BusinessException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "Email đã được sử dụng");
        }

        Role targetRole = request.getRole() != null ? request.getRole() : Role.CUSTOMER;
        if (targetRole == Role.ADMIN) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN_ROLE", "Không được phép tự đăng ký vai trò ADMIN");
        }

        User user = userRepository.save(User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .fullName(request.getFullName().trim())
                .phone(request.getPhone().trim())
                .role(targetRole)
                .tokenVersion(1)
                .isLocked(false)
                .failedLoginCount(0)
                .build());

        return buildAuthResponse(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new BusinessException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                        "Email hoặc mật khẩu không chính xác"));

        if (Boolean.TRUE.equals(user.getIsLocked())) {
            throw new BusinessException(HttpStatus.LOCKED, "ACCOUNT_LOCKED", "Tài khoản đã bị quản trị viên khóa");
        }
        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                    "Email hoặc mật khẩu không chính xác");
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

    @Transactional(readOnly = true)
    public Page<UserProfileResponse> listUsers(Role role, Boolean locked, String keyword, Pageable pageable) {
        java.util.List<Role> roles = role != null
                ? java.util.List.of(role)
                : java.util.List.of(Role.values());
        java.util.List<Boolean> lockStates = locked != null
                ? java.util.List.of(locked)
                : java.util.List.of(Boolean.TRUE, Boolean.FALSE);
        String kwPattern = (keyword != null && !keyword.isBlank())
                ? "%" + keyword.trim().toLowerCase(java.util.Locale.ROOT) + "%"
                : "%";
        return userRepository.searchAdminUsers(roles, lockStates, kwPattern, pageable)
                .map(UserProfileResponse::from);
    }

    @Transactional
    public UserProfileResponse setAccountLocked(Long targetUserId, Long adminId, boolean locked) {
        if (locked && targetUserId.equals(adminId)) {
            throw new BusinessException("CANNOT_LOCK_SELF", "Không thể tự khóa tài khoản của chính mình");
        }
        User target = findUserOrThrow(targetUserId);
        target.setIsLocked(locked);
        if (locked) {
            target.setTokenVersion(target.getTokenVersion() + 1);
        }
        return UserProfileResponse.from(userRepository.save(target));
    }

    private User findUserOrThrow(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng id=" + userId));
    }

    private AuthResponse buildAuthResponse(User user) {
        return AuthResponse.builder()
                .user(UserProfileResponse.from(user))
                .accessToken(jwtService.generateToken(user))
                .expiresInMs(jwtService.getExpirationMs())
                .build();
    }
}
