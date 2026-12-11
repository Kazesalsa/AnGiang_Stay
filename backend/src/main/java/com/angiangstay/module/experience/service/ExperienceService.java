package com.angiangstay.module.experience.service;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.util.InputSanitizer;
import com.angiangstay.module.experience.dto.ExperienceRequest;
import com.angiangstay.module.experience.dto.ExperienceResponse;
import com.angiangstay.module.experience.entity.Experience;
import com.angiangstay.module.experience.repository.ExperienceRepository;
import com.angiangstay.module.zone.entity.Zone;
import com.angiangstay.module.zone.repository.ZoneRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class ExperienceService {

    private final ExperienceRepository experienceRepository;
    private final ZoneRepository zoneRepository;

    @Transactional(readOnly = true)
    public List<ExperienceResponse> listPublicExperiences(ZoneCode zoneCode, String keyword) {
        List<Experience> items = zoneCode != null
                ? experienceRepository.findByZone_CodeAndIsActiveTrue(zoneCode)
                : experienceRepository.findByIsActiveTrue();

        String normalizedKeyword = keyword != null && !keyword.isBlank()
                ? keyword.trim().toLowerCase(Locale.ROOT)
                : null;

        return items.stream()
                .filter(e -> normalizedKeyword == null
                        || e.getName().toLowerCase(Locale.ROOT).contains(normalizedKeyword)
                        || e.getPartnerName().toLowerCase(Locale.ROOT).contains(normalizedKeyword))
                .map(ExperienceResponse::fromPublic)
                .toList();
    }

    @Transactional(readOnly = true)
    public ExperienceResponse getPublicExperience(Long id) {
        Experience exp = experienceRepository.findById(id)
                .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy trải nghiệm id=" + id));
        return ExperienceResponse.fromPublic(exp);
    }

    @Transactional(readOnly = true)
    public List<ExperienceResponse> listAdminExperiences(ZoneCode zoneCode) {
        List<Experience> all = experienceRepository.findAll(Sort.by(Sort.Direction.ASC, "id"));
        return all.stream()
                .filter(e -> zoneCode == null || e.getZone().getCode() == zoneCode)
                .map(ExperienceResponse::fromAdmin)
                .toList();
    }

    @Transactional
    public ExperienceResponse createExperience(ExperienceRequest request) {
        Zone zone = zoneRepository.findById(request.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + request.getZoneId()));

        Experience exp = Experience.builder()
                .zone(zone)
                .name(InputSanitizer.sanitizePlainText(request.getName()))
                .price(request.getPrice())
                .partnerName(InputSanitizer.sanitizePlainText(request.getPartnerName()))
                .marginRate(request.getMarginRate())
                .isActive(request.getIsActive() == null || request.getIsActive())
                .build();

        return ExperienceResponse.fromAdmin(experienceRepository.save(exp));
    }

    @Transactional
    public ExperienceResponse updateExperience(Long id, ExperienceRequest request) {
        Experience exp = experienceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy trải nghiệm id=" + id));
        Zone zone = zoneRepository.findById(request.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + request.getZoneId()));

        exp.setZone(zone);
        exp.setName(InputSanitizer.sanitizePlainText(request.getName()));
        exp.setPrice(request.getPrice());
        exp.setPartnerName(InputSanitizer.sanitizePlainText(request.getPartnerName()));
        exp.setMarginRate(request.getMarginRate());
        if (request.getIsActive() != null) {
            exp.setIsActive(request.getIsActive());
        }
        return ExperienceResponse.fromAdmin(experienceRepository.save(exp));
    }

    @Transactional
    public ExperienceResponse setExperienceActive(Long id, boolean active) {
        Experience exp = experienceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy trải nghiệm id=" + id));
        exp.setIsActive(active);
        return ExperienceResponse.fromAdmin(experienceRepository.save(exp));
    }
}
