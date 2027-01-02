package com.angiangstay.common.config;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.security.*;
import com.angiangstay.module.analytics.service.SecurityLogService;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.*;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.*;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.web.cors.*;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;
    private final SecurityLogService securityLogService;

    @Value("${springdoc.api-docs.enabled:true}")
    private boolean docsEnabled;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

    @Value("${app.cors.extra-origins:}")
    private String extraOrigins;

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        List<String> origins = allowedOrigins();
        if (origins.isEmpty()) throw new IllegalStateException("app.frontend-url không được để trống");
        CorsConfiguration c = new CorsConfiguration();
        c.setAllowedOriginPatterns(origins);
        c.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        c.setAllowedHeaders(List.of("Content-Type", "Authorization", "Accept"));
        c.setAllowCredentials(true);
        c.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource s = new UrlBasedCorsConfigurationSource();
        s.registerCorsConfiguration("/**", c);
        return s;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        List<String> open = new ArrayList<>(
            List.of(
                "/actuator/health",
                "/api/v1/auth/register",
                "/api/v1/auth/login",
                "/api/v1/auth/logout",
                "/api/v1/public/**",
                "/api/v1/webhooks/**"
            )
        );
        if (docsEnabled) open.addAll(List.of("/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs/**"));
        return http
            .cors(c -> c.configurationSource(corsConfigurationSource()))
            .csrf(AbstractHttpConfigurer::disable)
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .headers(h -> {
                h.frameOptions(f -> f.deny());
                h.referrerPolicy(r -> r.policy(ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN));
                h.httpStrictTransportSecurity(s -> s.includeSubDomains(true).maxAgeInSeconds(31_536_000));
                h.permissionsPolicyHeader(p -> p.policy("geolocation=(), camera=(), microphone=()"));
                if (!docsEnabled) h.contentSecurityPolicy(c ->
                    c.policyDirectives("default-src 'none'; frame-ancestors 'none'")
                );
            })
            .exceptionHandling(ex ->
                ex
                    .authenticationEntryPoint((q, r, e) ->
                        writeJsonError(r, 401, "UNAUTHORIZED", "Vui lòng đăng nhập để tiếp tục")
                    )
                    .accessDeniedHandler((q, r, e) -> {
                        var auth = SecurityContextHolder.getContext().getAuthentication();
                        Long uid = null;
                        String role = null;
                        if (auth != null && auth.getPrincipal() instanceof CustomUserDetails d) {
                            uid = d.getId();
                            role = d.getRole().name();
                        }
                        String ip = q.getHeader("X-Real-IP");
                        if (ip == null || ip.isBlank()) ip = q.getRemoteAddr();
                        securityLogService.recordEvent(
                            "UNAUTHORIZED_ACCESS",
                            uid,
                            role,
                            ip,
                            q.getRequestURI(),
                            "Truy cập trái quyền (403) tới " + q.getMethod() + " " + q.getRequestURI()
                        );
                        writeJsonError(r, 403, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này");
                    })
            )
            .authorizeHttpRequests(a ->
                a
                    .requestMatchers(open.toArray(String[]::new))
                    .permitAll()
                    .requestMatchers(HttpMethod.GET, "/uploads/**")
                    .permitAll()
                    .requestMatchers("/api/v1/admin/**")
                    .hasRole("ADMIN")
                    .requestMatchers("/api/v1/host/media/**")
                    .hasAnyRole("HOST", "ADMIN")
                    .requestMatchers("/api/v1/host/**")
                    .hasRole("HOST")
                    .anyRequest()
                    .authenticated()
            )
            .addFilterBefore(originGuard(), UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(jwtFilter(), UsernamePasswordAuthenticationFilter.class)
            .build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    private List<String> allowedOrigins() {
        List<String> list = new ArrayList<>();
        for (String raw : List.of(frontendUrl, extraOrigins)) {
            if (raw == null || raw.isBlank()) continue;
            Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .forEach(list::add);
        }
        return list;
    }

    private OncePerRequestFilter originGuard() {
        List<String> allowed = allowedOrigins();
        return new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain ch)
                throws ServletException, IOException
            {
                String origin = req.getHeader("Origin");
                if (
                    origin != null &&
                    !List.of("GET", "HEAD", "OPTIONS").contains(req.getMethod()) &&
                    !allowed.contains(origin) &&
                    !sameHost(req, origin)
                ) {
                    writeJsonError(res, 403, "FORBIDDEN_ORIGIN", "Nguồn gửi yêu cầu không hợp lệ");
                    return;
                }
                ch.doFilter(req, res);
            }
        };
    }

    /** Xác thực JWT (cookie HttpOnly access_token hoặc Bearer); kiểm tra token_version + khóa tài khoản. */
    private OncePerRequestFilter jwtFilter() {
        return new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain ch)
                throws ServletException, IOException
            {
                String token = resolveToken(req);
                if (token != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                    try {
                        Claims c = jwtService.parseClaims(token);
                        User u = userRepository.findById(Long.parseLong(c.getSubject())).orElse(null);
                        if (u != null && u.getTokenVersion().equals(c.get("tv", Integer.class))) {
                            CustomUserDetails d = new CustomUserDetails(u);
                            if (d.isEnabled() && d.isAccountNonLocked()) {
                                var auth = new UsernamePasswordAuthenticationToken(
                                    d,
                                    null,
                                    d.getAuthorities()
                                );
                                auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(req));
                                SecurityContextHolder.getContext().setAuthentication(auth);
                            }
                        }
                    } catch (JwtException | IllegalArgumentException ex) {
                        logger.debug("JWT không hợp lệ hoặc đã hết hạn");
                    }
                }
                ch.doFilter(req, res);
            }
        };
    }

    private static String resolveToken(HttpServletRequest req) {
        if (req.getCookies() != null) for (Cookie c : req.getCookies())
            if (
                JwtService.ACCESS_TOKEN_COOKIE.equals(c.getName()) &&
                c.getValue() != null &&
                !c.getValue().isBlank()
            ) return c.getValue();
        String h = req.getHeader(HttpHeaders.AUTHORIZATION);
        String b = h != null && h.startsWith("Bearer ") ? h.substring(7).trim() : "";
        return b.isEmpty() ? null : b;
    }

    private static boolean sameHost(HttpServletRequest req, String origin) {
        try {
            return req.getServerName().equalsIgnoreCase(URI.create(origin).getHost());
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private void writeJsonError(
        HttpServletResponse res,
        int status,
        String code,
        String msg
    ) throws IOException {
        res.setStatus(status);
        res.setCharacterEncoding(StandardCharsets.UTF_8.name());
        res.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(res.getWriter(), ApiResponse.error(code, msg));
    }
}
