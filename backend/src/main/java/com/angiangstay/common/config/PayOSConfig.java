package com.angiangstay.common.config;

import jakarta.annotation.PostConstruct;
import lombok.Getter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import vn.payos.PayOS;

@Getter
@Configuration
public class PayOSConfig {

    @Value("${app.payos.client-id:}")
    private String clientId;

    @Value("${app.payos.api-key:}")
    private String apiKey;

    @Value("${app.payos.checksum-key:}")
    private String checksumKey;

    @Value("${app.payos.return-url:http://localhost:3000/payment/success}")
    private String returnUrl;

    @Value("${app.payos.cancel-url:http://localhost:3000/payment/cancel}")
    private String cancelUrl;

    private PayOS client;

    @PostConstruct
    public void init() {
        if (isConfigured()) {
            this.client = new PayOS(clientId, apiKey, checksumKey);
        }
    }

    public boolean isConfigured() {
        return clientId != null && !clientId.isBlank()
                && apiKey != null && !apiKey.isBlank()
                && checksumKey != null && !checksumKey.isBlank()
                && !clientId.startsWith("your-");
    }
}
