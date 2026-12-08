package com.angiangstay.module.marketing.repository;

import com.angiangstay.module.marketing.entity.Affiliate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AffiliateRepository extends JpaRepository<Affiliate, Long> {

    Optional<Affiliate> findByCodeIgnoreCase(String code);
}
