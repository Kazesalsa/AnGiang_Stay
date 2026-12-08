package com.angiangstay.module.zone.repository;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.zone.entity.Zone;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ZoneRepository extends JpaRepository<Zone, Long> {

    Optional<Zone> findByCode(ZoneCode code);
}
