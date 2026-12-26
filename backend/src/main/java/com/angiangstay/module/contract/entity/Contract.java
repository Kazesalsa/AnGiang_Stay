package com.angiangstay.module.contract.entity;

import com.angiangstay.module.booking.entity.Booking;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.*;

@Entity
@Table(name = "contracts")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Contract {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_id", nullable = false, unique = true)
    private Booking booking;

    @Column(name = "contract_code", nullable = false, unique = true, length = 40)
    private String contractCode;

    @Column(name = "payload_hash", nullable = false, length = 64)
    private String payloadHash;

    @Column(name = "digital_signature", nullable = false, columnDefinition = "TEXT")
    private String digitalSignature;

    @Column(name = "qr_verify_token", nullable = false, unique = true, length = 100)
    private String qrVerifyToken;

    @Column(name = "signed_at", nullable = false)
    private LocalDateTime signedAt;
}
