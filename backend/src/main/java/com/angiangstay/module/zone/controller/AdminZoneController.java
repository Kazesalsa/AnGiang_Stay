package com.angiangstay.module.zone.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.zone.dto.AttractionRequest;
import com.angiangstay.module.zone.dto.AttractionResponse;
import com.angiangstay.module.zone.service.ZoneService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Admin - Attractions", description = "Quản trị 12 điểm tham quan GPS (chỉ ADMIN)")
@RestController
@RequestMapping("/api/v1/admin/attractions")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminZoneController {

    private final ZoneService zoneService;

    @Operation(summary = "Thêm điểm tham quan GPS")
    @PostMapping
    public ResponseEntity<ApiResponse<AttractionResponse>> createAttraction(
            @Valid @RequestBody AttractionRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Thêm điểm tham quan thành công", zoneService.createAttraction(request)));
    }

    @Operation(summary = "Cập nhật điểm tham quan GPS")
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<AttractionResponse>> updateAttraction(
            @PathVariable Long id,
            @Valid @RequestBody AttractionRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật điểm tham quan thành công",
                zoneService.updateAttraction(id, request)));
    }

    @Operation(summary = "Xóa điểm tham quan GPS")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteAttraction(@PathVariable Long id) {
        zoneService.deleteAttraction(id);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa điểm tham quan", null));
    }
}
