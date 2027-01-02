package com.angiangstay.common.util;

import com.angiangstay.common.security.ClientIpResolver;
import jakarta.servlet.http.HttpServletRequest;

public final class ClientIpUtil {

    private ClientIpUtil() {}

    /**
     * Trích xuất IP khách: chỉ tin X-Real-IP / X-Forwarded-For khi request đi qua reverse proxy nội bộ
     * (Nginx trong mạng Docker/VPC), tránh giả mạo IP khi gọi thẳng vào backend. Kết quả tối đa 45 ký tự.
     */
    public static String resolve(HttpServletRequest req) {
        return ClientIpResolver.resolve(req);
    }
}
