package com.angiangstay.module.homestay.repository;

import com.angiangstay.module.homestay.entity.RoomType;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RoomTypeRepository extends JpaRepository<RoomType, Long> {
    List<RoomType> findByHomestay_Id(Long homestayId);
}
