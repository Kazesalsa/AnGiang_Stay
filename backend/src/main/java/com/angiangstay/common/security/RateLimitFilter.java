package com.angiangstay.common.security;

import com.angiangstay.common.enums.SecurityEventType;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.securitylog.service.SecurityLogService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Bộ lọc Rate Limiting theo IP (cửa sổ trượt 60 giây) bảo vệ 2 điểm nóng:
 * - POST /api/v1/auth/login (chống Brute-force: tối đa 10 lần/phút/IP)
 * - POST /api/v1/bookings   (chống Booking Spam: tối đa 5 lần/phút/IP)
 */
@Component
@RequiredArgsConstructor
public class RateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_SECONDS = 60L;
    private static final int LOGIN_MAX_REQUESTS = 10;
    private static final int BOOKING_MAX_REQUESTS = 5;

    private final ConcurrentHashMap<String, Deque<Long>> requestWindows = new ConcurrentHashMap<>();
    private final SecurityLogService securityLogService;
    private final ObjectMapper objectMapper;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        if (HttpMethod.POST.matches(request.getMethod())) {
            String uri = request.getRequestURI();
            String clientIp = SecurityLogService.extractClientIp(request);

            if ("/api/v1/auth/login".equals(uri)
                    && isRateLimited("login:" + clientIp, LOGIN_MAX_REQUESTS)) {
                securityLogService.log(
                        SecurityEventType.BRUTE_FORCE,
                        null,
                        "GUEST",
                        request,
                        "Vượt giới hạn tốc độ đăng nhập (" + LOGIN_MAX_REQUESTS + " lần/phút) từ IP " + clientIp
                );
                rejectTooManyRequests(response, "Thao tác đăng nhập quá nhanh, vui lòng thử lại sau 1 phút");
                return;
            }

            if ("/api/v1/bookings".equals(uri)
                    && isRateLimited("booking:" + clientIp, BOOKING_MAX_REQUESTS)) {
                securityLogService.log(
                        SecurityEventType.BOOKING_SPAM,
                        null,
                        "CUSTOMER",
                        request,
                        "Nghi ngờ spam giữ chỗ đặt phòng (>" + BOOKING_MAX_REQUESTS + " lần/phút) từ IP " + clientIp
                );
                rejectTooManyRequests(response, "Bạn gửi yêu cầu giữ chỗ quá nhanh, vui lòng thử lại sau 1 phút");
                return;
            }
        }
        filterChain.doFilter(request, response);
    }

    private boolean isRateLimited(String bucketKey, int maxRequests) {
        long now = Instant.now().getEpochSecond();
        long cutoff = now - WINDOW_SECONDS;
        Deque<Long> timestamps = requestWindows.computeIfAbsent(bucketKey, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst() <= cutoff) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= maxRequests) {
                return true;
            }
            timestamps.addLast(now);
            return false;
        }
    }

    private void rejectTooManyRequests(HttpServletResponse response, String message) throws IOException {
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(response.getWriter(), ApiResponse.error("RATE_LIMIT_EXCEEDED", message));
    }
}
