package com.angiangstay.module.homestay.repository;

import com.angiangstay.common.enums.ApprovalStatus;
import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.homestay.entity.Homestay;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface HomestayRepository extends JpaRepository<Homestay, Long> {
    Optional<Homestay> findBySlug(String slug);
    boolean existsBySlug(String slug);
    List<Homestay> findByHost_IdOrderByIdDesc(Long hostId);

    @Query("""
            SELECT h FROM Homestay h
            WHERE h.approvalStatus IN :statuses AND h.zone.code IN :zoneCodes
              AND LOWER(CONCAT(h.name, ' ', h.slug, ' ', h.host.fullName, ' ', h.zone.name)) LIKE :kw
            """)
    Page<Homestay> searchAdminHomestays(@Param("statuses") List<ApprovalStatus> statuses,
                                        @Param("zoneCodes") List<ZoneCode> zoneCodes,
                                        @Param("kw") String kwPattern, Pageable pageable);
}
