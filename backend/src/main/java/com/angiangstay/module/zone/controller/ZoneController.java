package com.angiangstay.module.zone.controller;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.zone.dto.AttractionRequest;
import com.angiangstay.module.zone.dto.AttractionResponse;
import com.angiangstay.module.zone.dto.ZoneResponse;
import com.angiangstay.module.zone.service.ZoneService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class ZoneController {

    private final ZoneService zoneService;

    @GetMapping("/api/v1/public/zones")
    public ResponseEntity<ApiResponse<List<ZoneResponse>>> listZones() {
        return ResponseEntity.ok(ApiResponse.ok(zoneService.listZones()));
    }

    @GetMapping("/api/v1/public/attractions")
    public ResponseEntity<ApiResponse<List<AttractionResponse>>> listAttractions(
            @RequestParam(required = false) ZoneCode zoneCode,
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng
    ) {
        return ResponseEntity.ok(ApiResponse.ok(zoneService.listAttractions(zoneCode, lat, lng)));
    }

    @PostMapping("/api/v1/admin/attractions")
    public ResponseEntity<ApiResponse<AttractionResponse>> createAttraction(
            @Valid @RequestBody AttractionRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Thêm điểm tham quan thành công", zoneService.createAttraction(request)));
    }

    @PutMapping("/api/v1/admin/attractions/{id}")
    public ResponseEntity<ApiResponse<AttractionResponse>> updateAttraction(
            @PathVariable Long id,
            @Valid @RequestBody AttractionRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật điểm tham quan thành công",
                zoneService.updateAttraction(id, request)));
    }

    @DeleteMapping("/api/v1/admin/attractions/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteAttraction(@PathVariable Long id) {
        zoneService.deleteAttraction(id);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa điểm tham quan", null));
    }
}
