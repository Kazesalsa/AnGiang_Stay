package com.angiangstay.module.experience.controller;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.experience.dto.ExperienceRequest;
import com.angiangstay.module.experience.dto.ExperienceResponse;
import com.angiangstay.module.experience.service.ExperienceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Admin - Experiences", description = "Quản trị danh sách 15 trải nghiệm du lịch bản địa (chỉ ADMIN)")
@RestController
@RequestMapping("/api/v1/admin/experiences")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminExperienceController {

    private final ExperienceService experienceService;

    @Operation(summary = "Danh sách toàn bộ trải nghiệm (gồm cả biên lợi nhuận & trạng thái ẩn)")
    @GetMapping
    public ResponseEntity<ApiResponse<List<ExperienceResponse>>> listAll(
            @RequestParam(required = false) ZoneCode zoneCode
    ) {
        return ResponseEntity.ok(ApiResponse.ok(experienceService.listAdminExperiences(zoneCode)));
    }

    @Operation(summary = "Tạo trải nghiệm bản địa mới")
    @PostMapping
    public ResponseEntity<ApiResponse<ExperienceResponse>> create(@Valid @RequestBody ExperienceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tạo trải nghiệm thành công", experienceService.createExperience(request)));
    }

    @Operation(summary = "Cập nhật trải nghiệm bản địa")
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<ExperienceResponse>> update(
            @PathVariable Long id,
            @Valid @RequestBody ExperienceRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật trải nghiệm thành công",
                experienceService.updateExperience(id, request)));
    }

    @Operation(summary = "Bật/tắt trạng thái hiển thị của trải nghiệm")
    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse<ExperienceResponse>> updateStatus(
            @PathVariable Long id,
            @RequestParam boolean active
    ) {
        return ResponseEntity.ok(ApiResponse.ok(active ? "Đã kích hoạt trải nghiệm" : "Đã ẩn trải nghiệm",
                experienceService.setExperienceActive(id, active)));
    }
}
