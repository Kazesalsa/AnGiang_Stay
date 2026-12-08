package com.angiangstay.module.zone.repository;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.zone.entity.Attraction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AttractionRepository extends JpaRepository<Attraction, Long> {

    List<Attraction> findByZone_Id(Long zoneId);

    List<Attraction> findByZone_Code(ZoneCode zoneCode);
}
