package com.angiangstay.module.zone.controller;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.module.zone.dto.AttractionResponse;
import com.angiangstay.module.zone.dto.ZoneResponse;
import com.angiangstay.module.zone.service.ZoneService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Public - Zones & GPS Map", description = "04 phân khu An Giang & 12 điểm tham quan GPS kèm khoảng cách Haversine")
@RestController
@RequestMapping("/api/v1/public")
@RequiredArgsConstructor
public class PublicZoneController {

    private final ZoneService zoneService;

    @Operation(summary = "Danh sách 04 phân khu An Giang")
    @GetMapping("/zones")
    public ResponseEntity<ApiResponse<List<ZoneResponse>>> listZones() {
        return ResponseEntity.ok(ApiResponse.ok(zoneService.listZones()));
    }

    @Operation(summary = "Chi tiết 01 phân khu theo mã (CHAU_DOC, TINH_BIEN, TRI_TON, LONG_XUYEN)")
    @GetMapping("/zones/{code}")
    public ResponseEntity<ApiResponse<ZoneResponse>> getZone(@PathVariable ZoneCode code) {
        return ResponseEntity.ok(ApiResponse.ok(zoneService.getZoneByCode(code)));
    }

    @Operation(summary = "Danh sách 12 điểm tham quan GPS (truyền thêm lat & lng để tính khoảng cách Haversine km)")
    @GetMapping("/attractions")
    public ResponseEntity<ApiResponse<List<AttractionResponse>>> listAttractions(
            @RequestParam(required = false) ZoneCode zoneCode,
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng
    ) {
        return ResponseEntity.ok(ApiResponse.ok(zoneService.listAttractions(zoneCode, lat, lng)));
    }
}
