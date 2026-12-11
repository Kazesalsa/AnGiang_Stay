package com.angiangstay.module.experience.controller;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.experience.dto.ExperienceResponse;
import com.angiangstay.module.experience.service.ExperienceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Public - Local Experiences", description = "Danh sách và chi tiết 15 trải nghiệm du lịch bản địa An Giang")
@RestController
@RequestMapping("/api/v1/public/experiences")
@RequiredArgsConstructor
public class PublicExperienceController {

    private final ExperienceService experienceService;

    @Operation(summary = "Danh sách trải nghiệm bản địa đang hoạt động (lọc theo phân khu, từ khóa)")
    @GetMapping
    public ResponseEntity<ApiResponse<List<ExperienceResponse>>> listExperiences(
            @RequestParam(required = false) ZoneCode zoneCode,
            @RequestParam(required = false) String keyword
    ) {
        return ResponseEntity.ok(ApiResponse.ok(experienceService.listPublicExperiences(zoneCode, keyword)));
    }

    @Operation(summary = "Chi tiết 01 trải nghiệm du lịch bản địa")
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ExperienceResponse>> getExperience(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(experienceService.getPublicExperience(id)));
    }
}
