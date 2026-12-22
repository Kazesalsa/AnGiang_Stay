package com.angiangstay.module.experience.controller;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.experience.dto.ExperienceRequest;
import com.angiangstay.module.experience.dto.ExperienceResponse;
import com.angiangstay.module.experience.service.ExperienceService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ExperienceController {

    private final ExperienceService service;

    @GetMapping("/public/experiences")
    public ApiResponse<List<ExperienceResponse>> listPublic(
        @RequestParam(required = false) ZoneCode zoneCode,
        @RequestParam(required = false) String keyword
    ) {
        return ApiResponse.ok(service.listPublicExperiences(zoneCode, keyword));
    }

    @GetMapping("/public/experiences/{id}")
    public ApiResponse<ExperienceResponse> getPublic(@PathVariable Long id) {
        return ApiResponse.ok(service.getPublicExperience(id));
    }

    @GetMapping("/admin/experiences")
    public ApiResponse<List<ExperienceResponse>> listAdmin(
        @RequestParam(required = false) ZoneCode zoneCode
    ) {
        return ApiResponse.ok(service.listAdminExperiences(zoneCode));
    }

    @PostMapping("/admin/experiences")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ExperienceResponse> create(@Valid @RequestBody ExperienceRequest request) {
        return ApiResponse.ok("Tạo trải nghiệm thành công", service.createExperience(request));
    }

    @PutMapping("/admin/experiences/{id}")
    public ApiResponse<ExperienceResponse> update(
        @PathVariable Long id,
        @Valid @RequestBody ExperienceRequest request
    ) {
        return ApiResponse.ok("Cập nhật trải nghiệm thành công", service.updateExperience(id, request));
    }

    @PatchMapping("/admin/experiences/{id}/status")
    public ApiResponse<ExperienceResponse> updateStatus(@PathVariable Long id, @RequestParam boolean active) {
        return ApiResponse.ok(
            active ? "Đã kích hoạt trải nghiệm" : "Đã ẩn trải nghiệm",
            service.setExperienceActive(id, active)
        );
    }
}
