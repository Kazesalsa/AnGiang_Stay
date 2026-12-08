package com.angiangstay.module.homestay.repository;

import com.angiangstay.module.homestay.entity.RoomLock;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface RoomLockRepository extends JpaRepository<RoomLock, Long> {

    List<RoomLock> findByRoom_IdAndLockDateBetween(Long roomId, LocalDate startDate, LocalDate endDate);

    boolean existsByRoom_IdAndLockDateGreaterThanEqualAndLockDateLessThan(
            Long roomId, LocalDate checkIn, LocalDate checkOut
    );

    void deleteByRoom_IdAndLockDate(Long roomId, LocalDate lockDate);
}
