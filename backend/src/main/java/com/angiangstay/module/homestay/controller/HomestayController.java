package com.angiangstay.module.homestay.controller;

import com.angiangstay.common.enums.ApprovalStatus;
import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.homestay.dto.HomestayDtos.*;
import com.angiangstay.module.homestay.service.HomestayService;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Host routes enforce strict ownership in {@link HomestayService}; /api/v1/host/** is HOST-only in SecurityConfig. */
@RestController
@RequiredArgsConstructor
public class HomestayController {

    private static final String DATE = "yyyy-MM-dd";
    private final HomestayService service;

    // --- PUBLIC ---

    @GetMapping("/api/v1/public/homestays")
    public ApiResponse<PageResponse<HomestaySummaryResponse>> search(
        @RequestParam(required = false) ZoneCode zoneCode,
        @RequestParam(required = false) String keyword,
        @RequestParam(required = false) @DateTimeFormat(pattern = DATE) LocalDate checkIn,
        @RequestParam(required = false) @DateTimeFormat(pattern = DATE) LocalDate checkOut,
        @RequestParam(required = false) Integer guests,
        @RequestParam(required = false) BigDecimal minPrice,
        @RequestParam(required = false) BigDecimal maxPrice,
        @RequestParam(required = false) String sort,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "12") int size
    ) {
        return ApiResponse.ok(
            service.searchPublicHomestays(
                zoneCode,
                keyword,
                checkIn,
                checkOut,
                guests,
                minPrice,
                maxPrice,
                sort,
                page,
                size
            )
        );
    }

    @GetMapping("/api/v1/public/homestays/slug/{slug}")
    public ApiResponse<HomestayDetailResponse> getBySlug(
        @PathVariable String slug,
        @RequestParam(required = false) @DateTimeFormat(pattern = DATE) LocalDate checkIn,
        @RequestParam(required = false) @DateTimeFormat(pattern = DATE) LocalDate checkOut
    ) {
        return ApiResponse.ok(service.getPublicHomestayBySlug(slug, checkIn, checkOut));
    }

    @GetMapping("/api/v1/public/rooms/{roomId}/calendar")
    public ApiResponse<List<RoomCalendarDayResponse>> calendar(
        @PathVariable Long roomId,
        @RequestParam(required = false) @DateTimeFormat(pattern = DATE) LocalDate fromDate,
        @RequestParam(required = false) @DateTimeFormat(pattern = DATE) LocalDate toDate
    ) {
        return ApiResponse.ok(service.getRoomCalendar(roomId, fromDate, toDate));
    }

    // --- HOST ---

    @GetMapping("/api/v1/host/homestays")
    public ApiResponse<List<HomestaySummaryResponse>> myHomestays(
        @AuthenticationPrincipal CustomUserDetails u
    ) {
        return ApiResponse.ok(service.listHostHomestays(u));
    }

    @GetMapping("/api/v1/host/homestays/{id}")
    public ApiResponse<HomestayDetailResponse> hostDetail(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id
    ) {
        return ApiResponse.ok(service.getHostHomestayDetail(u, id));
    }

    @PostMapping("/api/v1/host/homestays")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<HomestaySummaryResponse> createHomestay(
        @AuthenticationPrincipal CustomUserDetails u,
        @Valid @RequestBody HomestayRequest r
    ) {
        return ApiResponse.ok("Tạo Homestay thành công", service.createHomestay(u, r));
    }

    @PutMapping("/api/v1/host/homestays/{id}")
    public ApiResponse<HomestaySummaryResponse> updateHomestay(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id,
        @Valid @RequestBody HomestayRequest r
    ) {
        return ApiResponse.ok("Cập nhật Homestay thành công", service.updateHomestay(u, id, r));
    }

    @PostMapping("/api/v1/host/homestays/{id}/submit")
    public ApiResponse<HomestaySummaryResponse> submitHomestay(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id
    ) {
        return ApiResponse.ok("Đã gửi duyệt Homestay cho Admin", service.submitHomestayForApproval(u, id));
    }

    @PostMapping("/api/v1/host/homestays/{id}/room-types")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<RoomTypeResponse> createRoomType(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id,
        @Valid @RequestBody RoomTypeRequest r
    ) {
        return ApiResponse.ok("Thêm hạng phòng thành công", service.createRoomType(u, id, r));
    }

    @PutMapping("/api/v1/host/room-types/{id}")
    public ApiResponse<RoomTypeResponse> updateRoomType(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id,
        @Valid @RequestBody RoomTypeRequest r
    ) {
        return ApiResponse.ok("Cập nhật hạng phòng thành công", service.updateRoomType(u, id, r));
    }

    @DeleteMapping("/api/v1/host/room-types/{id}")
    public ApiResponse<Void> deleteRoomType(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id
    ) {
        service.deleteRoomType(u, id);
        return ApiResponse.ok("Đã xóa hạng phòng", null);
    }

    @PostMapping("/api/v1/host/room-types/{id}/rooms")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<RoomResponse> createRoom(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id,
        @Valid @RequestBody RoomRequest r
    ) {
        return ApiResponse.ok("Thêm phòng thành công", service.createRoom(u, id, r));
    }

    @PutMapping("/api/v1/host/rooms/{id}")
    public ApiResponse<RoomResponse> updateRoom(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id,
        @Valid @RequestBody RoomRequest r
    ) {
        return ApiResponse.ok("Cập nhật phòng thành công", service.updateRoom(u, id, r));
    }

    @DeleteMapping("/api/v1/host/rooms/{id}")
    public ApiResponse<Void> deleteRoom(@AuthenticationPrincipal CustomUserDetails u, @PathVariable Long id) {
        service.deleteRoom(u, id);
        return ApiResponse.ok("Đã xóa phòng", null);
    }

    @PostMapping("/api/v1/host/rooms/{id}/locks")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<List<RoomLockResponse>> lockRoom(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id,
        @Valid @RequestBody RoomLockRequest r
    ) {
        return ApiResponse.ok("Đã khóa lịch phòng", service.lockRoomDates(u, id, r));
    }

    @DeleteMapping("/api/v1/host/rooms/{id}/locks")
    public ApiResponse<Void> unlockRoom(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id,
        @RequestParam @DateTimeFormat(pattern = DATE) LocalDate lockDate
    ) {
        service.unlockRoomDate(u, id, lockDate);
        return ApiResponse.ok("Đã mở khóa ngày " + lockDate, null);
    }

    // --- ADMIN ---

    @GetMapping("/api/v1/admin/homestays")
    public ApiResponse<PageResponse<HomestaySummaryResponse>> adminHomestays(
        @RequestParam(required = false) ApprovalStatus status,
        @RequestParam(required = false) ZoneCode zoneCode,
        @RequestParam(required = false) String q,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(required = false) Integer limit
    ) {
        int pageSize = Math.max(1, Math.min(limit != null ? limit : size, 100));
        return ApiResponse.ok(
            service.listAdminHomestays(
                status,
                zoneCode,
                q,
                PageRequest.of(Math.max(0, page), pageSize, Sort.by(Sort.Direction.DESC, "id"))
            )
        );
    }

    @GetMapping("/api/v1/admin/homestays/{id}")
    public ApiResponse<HomestayDetailResponse> adminHomestayDetail(@PathVariable Long id) {
        return ApiResponse.ok(service.getAdminHomestayDetail(id));
    }

    @PatchMapping("/api/v1/admin/homestays/{id}/approval")
    public ApiResponse<HomestaySummaryResponse> updateApproval(
        @PathVariable Long id,
        @RequestParam ApprovalStatus status
    ) {
        return ApiResponse.ok(
            "Cập nhật trạng thái duyệt thành công",
            service.updateApprovalStatus(id, status)
        );
    }
}
