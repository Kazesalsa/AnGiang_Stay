package com.angiangstay.common.security;

import jakarta.servlet.http.HttpServletRequest;
import java.util.regex.Pattern;

/**
 * Trích xuất địa chỉ IP client an toàn cho security_logs (VARCHAR(45)).
 * Chỉ tin cậy X-Real-IP / X-Forwarded-For khi kết nối trực tiếp đến từ reverse proxy nội bộ (loopback / mạng private Docker/VPC).
 */
public final class ClientIpResolver {

    private static final int MAX_IP_LEN = 45;
    private static final Pattern SAFE_IP_RE = Pattern.compile("^[0-9a-fA-F:.%]{1,45}$");

    private ClientIpResolver() {}

    public static String resolve(HttpServletRequest req) {
        if (req == null) return "0.0.0.0";
        String remote = sanitize(req.getRemoteAddr());
        if (isTrustedProxy(remote)) {
            String xRealIp = sanitize(req.getHeader("X-Real-IP"));
            if (xRealIp != null) return xRealIp;
            String xff = req.getHeader("X-Forwarded-For");
            if (xff != null && !xff.isBlank()) {
                String firstHop = sanitize(xff.split(",")[0]);
                if (firstHop != null) return firstHop;
            }
        }
        return remote != null ? remote : "0.0.0.0";
    }

    public static String sanitizeOrDefault(String ip) {
        String clean = sanitize(ip);
        return clean != null ? clean : "0.0.0.0";
    }

    private static String sanitize(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String s = raw.trim();
        if (s.startsWith("[") && s.contains("]")) {
            s = s.substring(1, s.indexOf(']'));
        } else if (s.indexOf(':') > 0 && s.indexOf(':') == s.lastIndexOf(':') && s.contains(".")) {
            // IPv4 kèm port dạng 1.2.3.4:54321
            s = s.substring(0, s.indexOf(':'));
        }
        if (s.length() > MAX_IP_LEN) s = s.substring(0, MAX_IP_LEN);
        return SAFE_IP_RE.matcher(s).matches() ? s : null;
    }

    private static boolean isTrustedProxy(String ip) {
        if (ip == null) return false;
        if ("127.0.0.1".equals(ip) || "::1".equals(ip) || "0:0:0:0:0:0:0:1".equals(ip)) return true;
        if (ip.startsWith("10.") || ip.startsWith("192.168.") || ip.startsWith("127.")) return true;
        if (ip.startsWith("172.")) {
            int secondDot = ip.indexOf('.', 4);
            if (secondDot > 4) {
                try {
                    int oct2 = Integer.parseInt(ip.substring(4, secondDot));
                    return oct2 >= 16 && oct2 <= 31;
                } catch (NumberFormatException ignored) {
                    return false;
                }
            }
        }
        return false;
    }
}
