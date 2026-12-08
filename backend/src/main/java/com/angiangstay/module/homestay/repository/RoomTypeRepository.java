package com.angiangstay.module.homestay.repository;

import com.angiangstay.module.homestay.entity.RoomType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RoomTypeRepository extends JpaRepository<RoomType, Long> {

    List<RoomType> findByHomestay_Id(Long homestayId);
}
