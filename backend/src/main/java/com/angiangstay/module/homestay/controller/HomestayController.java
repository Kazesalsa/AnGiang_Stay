package com.angiangstay.module.homestay.controller;

import com.angiangstay.common.enums.ApprovalStatus;
import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.homestay.dto.*;
import com.angiangstay.module.homestay.service.HomestayService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class HomestayController {

    private final HomestayService homestayService;

    // --- PUBLIC ---

    @GetMapping("/api/v1/public/homestays")
    public ResponseEntity<ApiResponse<PageResponse<HomestaySummaryResponse>>> searchHomestays(
            @RequestParam(required = false) ZoneCode zoneCode,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkIn,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkOut,
            @RequestParam(required = false) Integer guests,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                homestayService.searchPublicHomestays(zoneCode, keyword, checkIn, checkOut, guests, minPrice, maxPrice, page, size)
        ));
    }

    @GetMapping("/api/v1/public/homestays/slug/{slug}")
    public ResponseEntity<ApiResponse<HomestayDetailResponse>> getBySlug(
            @PathVariable String slug,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkIn,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkOut
    ) {
        return ResponseEntity.ok(ApiResponse.ok(homestayService.getPublicHomestayBySlug(slug, checkIn, checkOut)));
    }

    @GetMapping("/api/v1/public/rooms/{roomId}/calendar")
    public ResponseEntity<ApiResponse<List<RoomCalendarDayResponse>>> getRoomCalendar(
            @PathVariable Long roomId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate
    ) {
        return ResponseEntity.ok(ApiResponse.ok(homestayService.getRoomCalendar(roomId, fromDate, toDate)));
    }

    // --- HOST ---

    @GetMapping("/api/v1/host/homestays")
    public ResponseEntity<ApiResponse<List<HomestaySummaryResponse>>> listMyHomestays(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(ApiResponse.ok(homestayService.listHostHomestays(currentUser)));
    }

    @GetMapping("/api/v1/host/homestays/{homestayId}")
    public ResponseEntity<ApiResponse<HomestayDetailResponse>> getHostDetail(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long homestayId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(homestayService.getHostHomestayDetail(currentUser, homestayId)));
    }

    @PostMapping("/api/v1/host/homestays")
    public ResponseEntity<ApiResponse<HomestaySummaryResponse>> createHomestay(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @Valid @RequestBody HomestayRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tạo Homestay thành công", homestayService.createHomestay(currentUser, request)));
    }

    @PutMapping("/api/v1/host/homestays/{homestayId}")
    public ResponseEntity<ApiResponse<HomestaySummaryResponse>> updateHomestay(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long homestayId,
            @Valid @RequestBody HomestayRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật Homestay thành công",
                homestayService.updateHomestay(currentUser, homestayId, request)));
    }

    @PostMapping("/api/v1/host/homestays/{homestayId}/room-types")
    public ResponseEntity<ApiResponse<RoomTypeResponse>> createRoomType(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long homestayId,
            @Valid @RequestBody RoomTypeRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Thêm hạng phòng thành công",
                        homestayService.createRoomType(currentUser, homestayId, request)));
    }

    @PutMapping("/api/v1/host/room-types/{roomTypeId}")
    public ResponseEntity<ApiResponse<RoomTypeResponse>> updateRoomType(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomTypeId,
            @Valid @RequestBody RoomTypeRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật hạng phòng thành công",
                homestayService.updateRoomType(currentUser, roomTypeId, request)));
    }

    @DeleteMapping("/api/v1/host/room-types/{roomTypeId}")
    public ResponseEntity<ApiResponse<Void>> deleteRoomType(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomTypeId
    ) {
        homestayService.deleteRoomType(currentUser, roomTypeId);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa hạng phòng", null));
    }

    @PostMapping("/api/v1/host/room-types/{roomTypeId}/rooms")
    public ResponseEntity<ApiResponse<RoomResponse>> createRoom(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomTypeId,
            @Valid @RequestBody RoomRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Thêm phòng thành công",
                        homestayService.createRoom(currentUser, roomTypeId, request)));
    }

    @PutMapping("/api/v1/host/rooms/{roomId}")
    public ResponseEntity<ApiResponse<RoomResponse>> updateRoom(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomId,
            @Valid @RequestBody RoomRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật phòng thành công",
                homestayService.updateRoom(currentUser, roomId, request)));
    }

    @DeleteMapping("/api/v1/host/rooms/{roomId}")
    public ResponseEntity<ApiResponse<Void>> deleteRoom(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomId
    ) {
        homestayService.deleteRoom(currentUser, roomId);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa phòng", null));
    }

    @PostMapping("/api/v1/host/rooms/{roomId}/locks")
    public ResponseEntity<ApiResponse<List<RoomLockResponse>>> lockRoom(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomId,
            @Valid @RequestBody RoomLockRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Đã khóa lịch phòng", homestayService.lockRoomDates(currentUser, roomId, request)));
    }

    @DeleteMapping("/api/v1/host/rooms/{roomId}/locks")
    public ResponseEntity<ApiResponse<Void>> unlockRoom(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate lockDate
    ) {
        homestayService.unlockRoomDate(currentUser, roomId, lockDate);
        return ResponseEntity.ok(ApiResponse.ok("Đã mở khóa ngày " + lockDate, null));
    }

    // --- ADMIN ---

    @GetMapping("/api/v1/admin/homestays")
    public ResponseEntity<ApiResponse<PageResponse<HomestaySummaryResponse>>> listAdminHomestays(
            @RequestParam(required = false) ApprovalStatus status,
            @RequestParam(required = false) ZoneCode zoneCode,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) Integer limit
    ) {
        int pageSize = Math.max(1, Math.min(limit != null ? limit : size, 100));
        Pageable pageable = PageRequest.of(Math.max(0, page), pageSize, Sort.by(Sort.Direction.DESC, "id"));
        return ResponseEntity.ok(ApiResponse.ok(homestayService.listAdminHomestays(status, zoneCode, q, pageable)));
    }

    @PatchMapping("/api/v1/admin/homestays/{homestayId}/approval")
    public ResponseEntity<ApiResponse<HomestaySummaryResponse>> updateApproval(
            @PathVariable Long homestayId,
            @RequestParam ApprovalStatus status
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật trạng thái duyệt thành công",
                homestayService.updateApprovalStatus(homestayId, status)));
    }
}
