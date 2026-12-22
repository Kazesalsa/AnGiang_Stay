package com.angiangstay.module.zone.controller;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.zone.dto.*;
import com.angiangstay.module.zone.service.ZoneService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ZoneController {

    private final ZoneService zoneService;

    @GetMapping("/public/zones")
    public ApiResponse<List<ZoneResponse>> listZones() {
        return ApiResponse.ok(zoneService.listZones());
    }

    @GetMapping("/public/attractions")
    public ApiResponse<List<AttractionResponse>> listAttractions(
        @RequestParam(required = false) ZoneCode zoneCode,
        @RequestParam(required = false) Double lat,
        @RequestParam(required = false) Double lng
    ) {
        return ApiResponse.ok(zoneService.listAttractions(zoneCode, lat, lng));
    }

    @PostMapping("/admin/attractions")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<AttractionResponse> createAttraction(@Valid @RequestBody AttractionRequest request) {
        return ApiResponse.ok("Thêm điểm tham quan thành công", zoneService.createAttraction(request));
    }

    @PutMapping("/admin/attractions/{id}")
    public ApiResponse<AttractionResponse> updateAttraction(
        @PathVariable Long id,
        @Valid @RequestBody AttractionRequest request
    ) {
        return ApiResponse.ok(
            "Cập nhật điểm tham quan thành công",
            zoneService.updateAttraction(id, request)
        );
    }

    @DeleteMapping("/admin/attractions/{id}")
    public ApiResponse<Void> deleteAttraction(@PathVariable Long id) {
        zoneService.deleteAttraction(id);
        return ApiResponse.ok("Đã xóa điểm tham quan", null);
    }
}
