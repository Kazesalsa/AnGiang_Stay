package com.angiangstay.common.config;

import lombok.Getter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import vn.payos.PayOS;

/**
 * Cấu hình tích hợp PayOS VietQR thật (kế thừa từ module PayOS LTWEB, chuẩn hóa Spring Boot).
 */
@Getter
@Configuration
public class PayOSConfig {

    @Value("${app.payos.client-id:}")
    private String clientId;

    @Value("${app.payos.api-key:}")
    private String apiKey;

    @Value("${app.payos.checksum-key:}")
    private String checksumKey;

    @Value("${app.payos.api-base-url:https://api-merchant.payos.vn}")
    private String apiBaseUrl;

    @Value("${app.payos.return-url:http://localhost:3000/payment/success}")
    private String returnUrl;

    @Value("${app.payos.cancel-url:http://localhost:3000/payment/cancel}")
    private String cancelUrl;

    private volatile PayOS payOSClient;

    public boolean isConfigured() {
        return clientId != null && !clientId.isBlank()
                && apiKey != null && !apiKey.isBlank()
                && checksumKey != null && !checksumKey.isBlank()
                && !clientId.startsWith("your-");
    }

    public PayOS getClient() {
        if (!isConfigured()) {
            return null;
        }
        if (payOSClient == null) {
            synchronized (this) {
                if (payOSClient == null) {
                    payOSClient = new PayOS(clientId, apiKey, checksumKey);
                }
            }
        }
        return payOSClient;
    }
}
