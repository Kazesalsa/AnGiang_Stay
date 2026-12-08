package com.angiangstay.module.payout.entity;

import com.angiangstay.common.enums.PayoutStatus;
import com.angiangstay.common.enums.PayoutType;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.booking.entity.Booking;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "payouts")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Payout {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_id", nullable = false, unique = true)
    private Booking booking;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "host_id", nullable = false)
    private User host;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "payout_type", nullable = false, columnDefinition = "payout_type")
    private PayoutType payoutType;

    @Column(name = "base_room_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal baseRoomAmount;

    @Builder.Default
    @Column(name = "commission_rate", nullable = false, precision = 4, scale = 2)
    private BigDecimal commissionRate = new BigDecimal("0.15");

    @Column(name = "platform_commission", nullable = false, precision = 12, scale = 2)
    private BigDecimal platformCommission;

    @Column(name = "host_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal hostAmount;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(nullable = false, columnDefinition = "payout_status")
    private PayoutStatus status = PayoutStatus.PENDING;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "released_by")
    private User releasedBy;

    @Column(name = "released_at")
    private LocalDateTime releasedAt;
}
