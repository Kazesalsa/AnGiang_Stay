package com.angiangstay.module.zone.repository;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.zone.entity.Attraction;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AttractionRepository extends JpaRepository<Attraction, Long> {
    List<Attraction> findByZone_Code(ZoneCode zoneCode);
}
