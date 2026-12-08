package com.angiangstay.module.payment.entity;

import com.angiangstay.common.enums.PaymentStatus;
import com.angiangstay.module.booking.entity.Booking;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "payments")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    @Column(name = "tx_id", nullable = false, unique = true, length = 100)
    private String txId;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Builder.Default
    @Column(name = "payment_method", nullable = false, length = 30)
    private String paymentMethod = "VIETQR_SANDBOX";

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(nullable = false, columnDefinition = "payment_status")
    private PaymentStatus status = PaymentStatus.PENDING;

    @Builder.Default
    @Column(name = "hmac_verified", nullable = false)
    private Boolean hmacVerified = false;

    @Column(name = "webhook_timestamp")
    private LocalDateTime webhookTimestamp;

    @Column(name = "paid_at")
    private LocalDateTime paidAt;
}
