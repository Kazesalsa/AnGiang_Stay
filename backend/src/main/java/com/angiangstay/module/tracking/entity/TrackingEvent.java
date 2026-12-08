package com.angiangstay.module.tracking.entity;

import com.angiangstay.common.enums.DeviceType;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.booking.entity.Booking;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Entity
@Table(name = "tracking_events")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TrackingEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "session_id", nullable = false, length = 80)
    private String sessionId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id")
    private Booking booking;

    @Column(name = "event_name", nullable = false, length = 50)
    private String eventName;

    @Column(name = "utm_source", length = 100)
    private String utmSource;

    @Column(name = "utm_campaign", length = 100)
    private String utmCampaign;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "device_type", nullable = false, columnDefinition = "device_type")
    private DeviceType deviceType;

    @Builder.Default
    @Column(name = "event_time", nullable = false, updatable = false)
    private LocalDateTime eventTime = LocalDateTime.now();

    @Builder.Default
    @Column(name = "is_demo", nullable = false)
    private Boolean isDemo = false;

    @PrePersist
    protected void onCreate() {
        if (eventTime == null) {
            eventTime = LocalDateTime.now();
        }
    }
}
