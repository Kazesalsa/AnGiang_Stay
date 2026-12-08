package com.angiangstay.module.pricing.repository;

import com.angiangstay.module.pricing.entity.PricingRule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface PricingRuleRepository extends JpaRepository<PricingRule, Long> {

    @Query("""
            SELECT pr FROM PricingRule pr
            WHERE (pr.zone IS NULL OR pr.zone.id = :zoneId)
              AND pr.startDate <= :stayDate
              AND pr.endDate >= :stayDate
            ORDER BY pr.priority ASC, pr.multiplier DESC
            """)
    List<PricingRule> findApplicableRules(@Param("zoneId") Long zoneId, @Param("stayDate") LocalDate stayDate);
}
