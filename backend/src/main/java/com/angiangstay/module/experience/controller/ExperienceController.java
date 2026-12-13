package com.angiangstay.module.experience.controller;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.experience.dto.ExperienceRequest;
import com.angiangstay.module.experience.dto.ExperienceResponse;
import com.angiangstay.module.experience.service.ExperienceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class ExperienceController {

    private final ExperienceService experienceService;

    @GetMapping("/api/v1/public/experiences")
    public ResponseEntity<ApiResponse<List<ExperienceResponse>>> listPublic(
            @RequestParam(required = false) ZoneCode zoneCode,
            @RequestParam(required = false) String keyword
    ) {
        return ResponseEntity.ok(ApiResponse.ok(experienceService.listPublicExperiences(zoneCode, keyword)));
    }

    @GetMapping("/api/v1/public/experiences/{id}")
    public ResponseEntity<ApiResponse<ExperienceResponse>> getPublic(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(experienceService.getPublicExperience(id)));
    }

    @GetMapping("/api/v1/admin/experiences")
    public ResponseEntity<ApiResponse<List<ExperienceResponse>>> listAdmin(
            @RequestParam(required = false) ZoneCode zoneCode
    ) {
        return ResponseEntity.ok(ApiResponse.ok(experienceService.listAdminExperiences(zoneCode)));
    }

    @PostMapping("/api/v1/admin/experiences")
    public ResponseEntity<ApiResponse<ExperienceResponse>> create(@Valid @RequestBody ExperienceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tạo trải nghiệm thành công", experienceService.createExperience(request)));
    }

    @PutMapping("/api/v1/admin/experiences/{id}")
    public ResponseEntity<ApiResponse<ExperienceResponse>> update(
            @PathVariable Long id,
            @Valid @RequestBody ExperienceRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật trải nghiệm thành công",
                experienceService.updateExperience(id, request)));
    }

    @PatchMapping("/api/v1/admin/experiences/{id}/status")
    public ResponseEntity<ApiResponse<ExperienceResponse>> updateStatus(
            @PathVariable Long id,
            @RequestParam boolean active
    ) {
        return ResponseEntity.ok(ApiResponse.ok(active ? "Đã kích hoạt trải nghiệm" : "Đã ẩn trải nghiệm",
                experienceService.setExperienceActive(id, active)));
    }
}
