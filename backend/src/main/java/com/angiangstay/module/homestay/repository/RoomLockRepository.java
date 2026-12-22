package com.angiangstay.module.homestay.repository;

import com.angiangstay.module.homestay.entity.RoomLock;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RoomLockRepository extends JpaRepository<RoomLock, Long> {
    List<RoomLock> findByRoom_IdAndLockDateBetweenOrderByLockDateAsc(
        Long roomId,
        LocalDate startDate,
        LocalDate endDate
    );
    boolean existsByRoom_IdAndLockDateGreaterThanEqualAndLockDateLessThan(
        Long roomId,
        LocalDate checkIn,
        LocalDate checkOut
    );
    Optional<RoomLock> findByRoom_IdAndLockDate(Long roomId, LocalDate lockDate);
}
