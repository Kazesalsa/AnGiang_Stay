package com.angiangstay.module.experience.repository;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.experience.entity.Experience;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ExperienceRepository extends JpaRepository<Experience, Long> {

    List<Experience> findByIsActiveTrue();

    List<Experience> findByZone_CodeAndIsActiveTrue(ZoneCode zoneCode);
}
