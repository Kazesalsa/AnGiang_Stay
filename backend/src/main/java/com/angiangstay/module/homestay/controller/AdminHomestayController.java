package com.angiangstay.module.homestay.controller;

import com.angiangstay.common.enums.ApprovalStatus;
import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.module.homestay.dto.ApprovalRequest;
import com.angiangstay.module.homestay.dto.HomestaySummaryResponse;
import com.angiangstay.module.homestay.service.HomestayService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Admin - Homestay Approvals", description = "Quản trị viên duyệt / từ chối Homestay đăng mới (chỉ ADMIN)")
@RestController
@RequestMapping("/api/v1/admin/homestays")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminHomestayController {

    private final HomestayService homestayService;

    @Operation(summary = "Danh sách toàn bộ Homestay (lọc theo trạng thái duyệt và phân khu)")
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<HomestaySummaryResponse>>> listAll(
            @RequestParam(required = false) ApprovalStatus status,
            @RequestParam(required = false) ZoneCode zoneCode,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 100), Sort.by(Sort.Direction.DESC, "id"));
        return ResponseEntity.ok(ApiResponse.ok(homestayService.listAdminHomestays(status, zoneCode, pageable)));
    }

    @Operation(summary = "Duyệt hoặc từ chối Homestay (APPROVED / REJECTED)")
    @PatchMapping("/{homestayId}/approval")
    public ResponseEntity<ApiResponse<HomestaySummaryResponse>> updateApproval(
            @PathVariable Long homestayId,
            @Valid @RequestBody ApprovalRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật trạng thái duyệt thành công",
                homestayService.updateApprovalStatus(homestayId, request.getApprovalStatus())));
    }
}
