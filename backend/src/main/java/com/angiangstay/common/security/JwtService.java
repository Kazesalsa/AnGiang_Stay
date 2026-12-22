package com.angiangstay.common.security;

import com.angiangstay.module.auth.entity.User;
import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.Duration;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.*;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    public static final String ACCESS_TOKEN_COOKIE = "access_token";
    private final SecretKey signingKey;
    private final long expirationMs;
    private final boolean cookieSecure;

    public JwtService(
        @Value("${app.jwt.secret}") String secret,
        @Value("${app.jwt.expiration-ms:86400000}") long expirationMs,
        @Value("${app.security.cookie-secure:false}") boolean cookieSecure,
        Environment env
    ) {
        if (
            env.acceptsProfiles(Profiles.of("prod")) &&
            (secret.length() < 32 || secret.startsWith("change-this"))
        ) {
            throw new IllegalStateException(
                "Profile prod yêu cầu JWT_SECRET tự sinh (>= 32 ký tự, khác giá trị mặc định/mẫu)"
            );
        }
        try {
            signingKey = Keys.hmacShaKeyFor(
                MessageDigest.getInstance("SHA-256").digest(secret.getBytes(StandardCharsets.UTF_8))
            );
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("Không thể khởi tạo khóa ký JWT", ex);
        }
        this.expirationMs = expirationMs;
        this.cookieSecure = cookieSecure;
    }

    public String generateToken(User u) {
        Date now = new Date();
        return Jwts.builder()
            .subject(String.valueOf(u.getId()))
            .claim("email", u.getEmail())
            .claim("role", u.getRole().name())
            .claim("tv", u.getTokenVersion())
            .issuedAt(now)
            .expiration(new Date(now.getTime() + expirationMs))
            .signWith(signingKey)
            .compact();
    }

    public Claims parseClaims(String token) {
        return Jwts.parser().verifyWith(signingKey).build().parseSignedClaims(token).getPayload();
    }

    public ResponseCookie buildAuthCookie(String token) {
        return cookie(token, Duration.ofMillis(expirationMs));
    }

    public ResponseCookie buildClearAuthCookie() {
        return cookie("", Duration.ZERO);
    }

    public long getExpirationMs() {
        return expirationMs;
    }

    private ResponseCookie cookie(String v, Duration age) {
        return ResponseCookie.from(ACCESS_TOKEN_COOKIE, v)
            .httpOnly(true)
            .secure(cookieSecure)
            .sameSite("Lax")
            .path("/")
            .maxAge(age)
            .build();
    }
}
