package com.angiangstay.module.auth.service;

import com.angiangstay.common.enums.Role;
import com.angiangstay.common.exception.*;
import com.angiangstay.common.security.JwtService;
import com.angiangstay.module.analytics.service.SecurityLogService;
import com.angiangstay.module.auth.dto.AuthDtos.*;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.repository.UserRepository;
import jakarta.annotation.PostConstruct;
import java.time.*;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    public static final String VN_PHONE_REGEX = "^(0[35789]\\d{8}|02\\d{9})$";
    private static final int MAX_FAILED_LOGINS = 5,
        LOCK_MINUTES = 15;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final SecurityLogService securityLogService;
    private String dummyHash;

    @PostConstruct
    void init() {
        dummyHash = passwordEncoder.encode("timing-equalizer");
    }

    public static String normalizePhone(String raw) {
        if (raw == null) return null;
        String p = raw.replaceAll("[\\s.\\-()]", "");
        return p.startsWith("+84") ? "0" + p.substring(3) : p.startsWith("84") ? "0" + p.substring(2) : p;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (userRepository.existsByEmailIgnoreCase(req.email())) throw new BusinessException(
            HttpStatus.CONFLICT,
            "EMAIL_ALREADY_EXISTS",
            "Email đã được sử dụng",
            "email"
        );
        if (userRepository.existsByPhone(req.phone())) throw new BusinessException(
            HttpStatus.CONFLICT,
            "PHONE_ALREADY_EXISTS",
            "Số điện thoại đã được sử dụng",
            "phone"
        );
        Role role = req.role() != null ? req.role() : Role.CUSTOMER;
        if (role == Role.ADMIN) throw new BusinessException(
            HttpStatus.FORBIDDEN,
            "FORBIDDEN_ROLE",
            "Không được phép tự đăng ký vai trò ADMIN"
        );
        return authResponse(
            userRepository.save(
                User.builder()
                    .email(req.email())
                    .passwordHash(passwordEncoder.encode(req.password()))
                    .fullName(req.fullName())
                    .phone(req.phone())
                    .role(role)
                    .build()
            )
        );
    }

    @Transactional(noRollbackFor = BusinessException.class)
    public AuthResponse login(LoginRequest req, String clientIp) {
        User u = userRepository
            .findByEmailIgnoreCase(req.email().trim().toLowerCase(Locale.ROOT))
            .orElse(null);
        if (u == null) {
            passwordEncoder.matches(req.password(), dummyHash);
            throw invalidCreds();
        }
        LocalDateTime now = LocalDateTime.now();
        if (Boolean.TRUE.equals(u.getIsLocked())) throw new BusinessException(
            HttpStatus.LOCKED,
            "ACCOUNT_LOCKED",
            "Tài khoản đã bị quản trị viên khóa"
        );
        if (u.getLockedUntil() != null) {
            if (u.getLockedUntil().isAfter(now)) throw new BusinessException(
                HttpStatus.LOCKED,
                "ACCOUNT_LOCKED",
                "Tài khoản tạm khóa do đăng nhập sai nhiều lần, vui lòng thử lại sau " +
                    (Duration.between(now, u.getLockedUntil()).toMinutes() + 1) +
                    " phút"
            );
            u.setFailedLoginCount(0);
            u.setLockedUntil(null);
        }
        if (!passwordEncoder.matches(req.password(), u.getPasswordHash())) {
            int failed = u.getFailedLoginCount() + 1;
            u.setFailedLoginCount(failed);
            if (failed >= MAX_FAILED_LOGINS) {
                u.setLockedUntil(now.plusMinutes(LOCK_MINUTES));
                userRepository.save(u);
                securityLogService.recordEvent(
                    "BRUTE_FORCE",
                    u.getId(),
                    u.getRole().name(),
                    clientIp,
                    "/api/v1/auth/login",
                    "Đăng nhập sai mật khẩu " + failed + " lần liên tiếp cho " + u.getEmail()
                );
                throw new BusinessException(
                    HttpStatus.LOCKED,
                    "ACCOUNT_LOCKED",
                    "Tài khoản tạm khóa " + LOCK_MINUTES + " phút do đăng nhập sai nhiều lần"
                );
            }
            userRepository.save(u);
            throw invalidCreds();
        }
        if (u.getFailedLoginCount() > 0 || u.getLockedUntil() != null) {
            u.setFailedLoginCount(0);
            u.setLockedUntil(null);
            userRepository.save(u);
        }
        return authResponse(u);
    }

    @Transactional
    public void logout(Long id) {
        userRepository.findById(id).ifPresent(u -> u.setTokenVersion(u.getTokenVersion() + 1));
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(Long id) {
        return UserProfileResponse.from(findUser(id));
    }

    @Transactional
    public UserProfileResponse updateProfile(Long id, UpdateProfileRequest req) {
        User u = findUser(id);
        if (userRepository.existsByPhoneAndIdNot(req.phone(), id)) {
            throw new BusinessException(
                HttpStatus.CONFLICT,
                "PHONE_ALREADY_EXISTS",
                "Số điện thoại đã được sử dụng bởi tài khoản khác",
                "phone"
            );
        }
        u.setFullName(req.fullName());
        u.setPhone(req.phone());
        return UserProfileResponse.from(userRepository.save(u));
    }

    @Transactional
    public AuthResponse changePassword(Long id, ChangePasswordRequest req) {
        User u = findUser(id);
        if (!passwordEncoder.matches(req.currentPassword(), u.getPasswordHash())) {
            throw new BusinessException(
                HttpStatus.BAD_REQUEST,
                "INVALID_CURRENT_PASSWORD",
                "Mật khẩu hiện tại không chính xác",
                "currentPassword"
            );
        }
        u.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        u.setTokenVersion(u.getTokenVersion() + 1);
        return authResponse(userRepository.save(u));
    }

    @Transactional(readOnly = true)
    public Page<UserProfileResponse> listUsers(Role role, Boolean locked, String kw, Pageable p) {
        String pat = kw != null && !kw.isBlank() ? "%" + kw.trim().toLowerCase(Locale.ROOT) + "%" : "%";
        return userRepository
            .searchAdminUsers(
                role != null ? List.of(role) : List.of(Role.values()),
                locked != null ? List.of(locked) : List.of(true, false),
                pat,
                p
            )
            .map(UserProfileResponse::from);
    }

    @Transactional
    public UserProfileResponse setAccountLocked(Long targetId, Long adminId, boolean locked) {
        if (locked && targetId.equals(adminId)) throw new BusinessException(
            "CANNOT_LOCK_SELF",
            "Không thể tự khóa tài khoản của chính mình"
        );
        User u = findUser(targetId);
        u.setIsLocked(locked);
        if (locked) u.setTokenVersion(u.getTokenVersion() + 1);
        else {
            u.setLockedUntil(null);
            u.setFailedLoginCount(0);
        }
        return UserProfileResponse.from(u);
    }

    private User findUser(Long id) {
        return userRepository
            .findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng id=" + id));
    }

    private static BusinessException invalidCreds() {
        return new BusinessException(
            HttpStatus.UNAUTHORIZED,
            "INVALID_CREDENTIALS",
            "Email hoặc mật khẩu không chính xác"
        );
    }

    private AuthResponse authResponse(User u) {
        return new AuthResponse(
            UserProfileResponse.from(u),
            jwtService.generateToken(u),
            jwtService.getExpirationMs()
        );
    }
}
