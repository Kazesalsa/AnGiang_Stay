package com.angiangstay.module.homestay.entity;

import com.angiangstay.module.auth.entity.User;
import jakarta.persistence.*;
import java.time.LocalDate;
import lombok.*;

@Entity
@Table(
    name = "room_locks",
    uniqueConstraints = @UniqueConstraint(
        name = "uq_room_locks_room_date",
        columnNames = { "room_id", "lock_date" }
    )
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoomLock {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "locked_by", nullable = false)
    private User lockedBy;

    @Column(name = "lock_date", nullable = false)
    private LocalDate lockDate;

    @Column(nullable = false, length = 200)
    private String reason;
}
