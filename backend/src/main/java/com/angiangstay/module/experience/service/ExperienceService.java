package com.angiangstay.module.experience.service;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.module.experience.dto.ExperienceRequest;
import com.angiangstay.module.experience.dto.ExperienceResponse;
import com.angiangstay.module.experience.entity.Experience;
import com.angiangstay.module.experience.repository.ExperienceRepository;
import com.angiangstay.module.zone.repository.ZoneRepository;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ExperienceService {

    private final ExperienceRepository experienceRepository;
    private final ZoneRepository zoneRepository;

    @Transactional(readOnly = true)
    public List<ExperienceResponse> listPublicExperiences(ZoneCode zoneCode, String keyword) {
        String kw = keyword == null ? "" : keyword.trim().toLowerCase(Locale.ROOT);
        if (kw.length() > 100) {
            throw new BusinessException("INVALID_KEYWORD", "Từ khóa tối đa 100 ký tự");
        }
        List<Experience> items =
            zoneCode != null
                ? experienceRepository.findByZone_CodeAndIsActiveTrue(zoneCode)
                : experienceRepository.findByIsActiveTrue();
        return items
            .stream()
            .filter(
                e ->
                    kw.isEmpty() ||
                    e.getName().toLowerCase(Locale.ROOT).contains(kw) ||
                    e.getPartnerName().toLowerCase(Locale.ROOT).contains(kw)
            )
            .map(e -> ExperienceResponse.from(e, false))
            .toList();
    }

    @Transactional(readOnly = true)
    public ExperienceResponse getPublicExperience(Long id) {
        return ExperienceResponse.from(find(id, true), false);
    }

    @Transactional(readOnly = true)
    public List<ExperienceResponse> listAdminExperiences(ZoneCode zoneCode) {
        return experienceRepository
            .findAll(Sort.by(Sort.Direction.ASC, "id"))
            .stream()
            .filter(e -> zoneCode == null || e.getZone().getCode() == zoneCode)
            .map(e -> ExperienceResponse.from(e, true))
            .toList();
    }

    @Transactional
    public ExperienceResponse createExperience(ExperienceRequest request) {
        return save(new Experience(), request);
    }

    @Transactional
    public ExperienceResponse updateExperience(Long id, ExperienceRequest request) {
        return save(find(id, false), request);
    }

    @Transactional
    public ExperienceResponse setExperienceActive(Long id, boolean active) {
        Experience exp = find(id, false);
        exp.setIsActive(active);
        return ExperienceResponse.from(experienceRepository.save(exp), true);
    }

    private Experience find(Long id, boolean activeOnly) {
        return experienceRepository
            .findById(id)
            .filter(e -> !activeOnly || Boolean.TRUE.equals(e.getIsActive()))
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy trải nghiệm id=" + id));
    }

    private ExperienceResponse save(Experience e, ExperienceRequest r) {
        e.setZone(
            zoneRepository
                .findById(r.zoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + r.zoneId()))
        );
        e.setName(r.name().trim());
        e.setPrice(r.price());
        e.setPartnerName(r.partnerName().trim());
        e.setMarginRate(r.marginRate());
        e.setIsActive(!Boolean.FALSE.equals(r.isActive()));
        return ExperienceResponse.from(experienceRepository.save(e), true);
    }
}
