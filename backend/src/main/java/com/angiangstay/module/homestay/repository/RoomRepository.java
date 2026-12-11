package com.angiangstay.module.homestay.repository;

import com.angiangstay.module.homestay.entity.Room;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RoomRepository extends JpaRepository<Room, Long> {

    List<Room> findByRoomType_IdOrderByRoomCodeAsc(Long roomTypeId);

    List<Room> findByRoomType_IdAndIsActiveTrue(Long roomTypeId);

    List<Room> findByRoomType_Homestay_Id(Long homestayId);

    List<Room> findByRoomType_Homestay_IdAndIsActiveTrue(Long homestayId);

    boolean existsByRoomType_IdAndRoomCodeIgnoreCase(Long roomTypeId, String roomCode);

    long countByIsActiveTrue();
}
