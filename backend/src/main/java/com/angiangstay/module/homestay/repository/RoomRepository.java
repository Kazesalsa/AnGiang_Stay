package com.angiangstay.module.homestay.repository;

import com.angiangstay.module.homestay.entity.Room;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface RoomRepository extends JpaRepository<Room, Long> {
    List<Room> findByRoomType_IdOrderByRoomCodeAsc(Long roomTypeId);
    List<Room> findByRoomType_IdAndIsActiveTrue(Long roomTypeId);
    List<Room> findByRoomType_Homestay_IdAndIsActiveTrue(Long homestayId);
    boolean existsByRoomType_IdAndRoomCodeIgnoreCase(Long roomTypeId, String roomCode);

    @Query("SELECT COUNT(b) > 0 FROM Booking b WHERE b.room.id = :roomId")
    boolean hasBookings(@Param("roomId") Long roomId);

    @Query("SELECT COUNT(b) > 0 FROM Booking b WHERE b.room.roomType.id = :typeId")
    boolean typeHasBookings(@Param("typeId") Long roomTypeId);
}
