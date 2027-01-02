package com.angiangstay.common.util;

import jakarta.servlet.http.HttpServletRequest;

public final class ClientIpUtil {

    private ClientIpUtil() {}

    /** Trích xuất IP khách ưu tiên header reverse-proxy (X-Real-IP -> X-Forwarded-For -> remoteAddr). */
    public static String resolve(HttpServletRequest req) {
        String ip = req.getHeader("X-Real-IP");
        if (ip != null && !ip.isBlank()) return ip.trim();
        String xff = req.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) return xff.split(",")[0].trim();
        return req.getRemoteAddr();
    }
}
