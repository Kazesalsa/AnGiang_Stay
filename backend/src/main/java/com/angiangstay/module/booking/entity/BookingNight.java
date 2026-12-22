package com.angiangstay.module.booking.entity;

import com.angiangstay.module.homestay.entity.Room;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.*;

@Entity
@Table(
    name = "booking_nights",
    uniqueConstraints = @UniqueConstraint(
        name = "uq_booking_nights_booking_date",
        columnNames = { "booking_id", "stay_date" }
    )
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BookingNight {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @Column(name = "stay_date", nullable = false)
    private LocalDate stayDate;

    @Column(name = "base_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal basePrice;

    @Column(nullable = false, precision = 4, scale = 2)
    private BigDecimal factor;

    @Column(name = "night_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal nightPrice;
}
