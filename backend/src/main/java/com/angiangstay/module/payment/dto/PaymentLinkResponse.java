package com.angiangstay.module.payment.dto;

import com.angiangstay.common.enums.PaymentStatus;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class PaymentLinkResponse {

    private Long paymentId;
    private Long bookingId;
    private String bookingCode;
    private String txId;
    private Long orderCode;
    private String paymentMethod;
    private String checkoutUrl;
    private String qrCode;
    private String bin;
    private String accountNumber;
    private String accountName;
    private BigDecimal amount;
    private PaymentStatus status;
    private LocalDateTime holdExpiresAt;
    private LocalDateTime paidAt;
}
