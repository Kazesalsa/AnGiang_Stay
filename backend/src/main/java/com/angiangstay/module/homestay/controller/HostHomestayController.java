package com.angiangstay.module.homestay.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.homestay.dto.*;
import com.angiangstay.module.homestay.service.HomestayService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@Tag(name = "Host - Homestays, Rooms & Manual Locks", description = "Chủ Homestay quản lý cơ sở, hạng phòng, phòng vật lý và khóa lịch thủ công (kiểm tra Ownership)")
@RestController
@RequestMapping("/api/v1/host")
@PreAuthorize("hasAnyRole('HOST', 'ADMIN')")
@RequiredArgsConstructor
public class HostHomestayController {

    private final HomestayService homestayService;

    @Operation(summary = "Danh sách Homestay của Host đang đăng nhập")
    @GetMapping("/homestays")
    public ResponseEntity<ApiResponse<List<HomestaySummaryResponse>>> listMyHomestays(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(ApiResponse.ok(homestayService.listHostHomestays(currentUser)));
    }

    @Operation(summary = "Chi tiết Homestay của Host (gồm cả phòng tạm ẩn)")
    @GetMapping("/homestays/{homestayId}")
    public ResponseEntity<ApiResponse<HomestayDetailResponse>> getDetail(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long homestayId,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok(homestayService.getHostHomestayDetail(currentUser, homestayId, httpRequest)));
    }

    @Operation(summary = "Đăng ký Homestay mới (mặc định PENDING chờ Admin duyệt)")
    @PostMapping("/homestays")
    public ResponseEntity<ApiResponse<HomestaySummaryResponse>> createHomestay(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @Valid @RequestBody HomestayRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tạo Homestay thành công", homestayService.createHomestay(currentUser, request)));
    }

    @Operation(summary = "Cập nhật thông tin Homestay của mình")
    @PutMapping("/homestays/{homestayId}")
    public ResponseEntity<ApiResponse<HomestaySummaryResponse>> updateHomestay(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long homestayId,
            @Valid @RequestBody HomestayRequest request,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật Homestay thành công",
                homestayService.updateHomestay(currentUser, homestayId, request, httpRequest)));
    }

    @Operation(summary = "Thêm hạng phòng (RoomType) cho Homestay")
    @PostMapping("/homestays/{homestayId}/room-types")
    public ResponseEntity<ApiResponse<RoomTypeResponse>> createRoomType(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long homestayId,
            @Valid @RequestBody RoomTypeRequest request,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Thêm hạng phòng thành công",
                        homestayService.createRoomType(currentUser, homestayId, request, httpRequest)));
    }

    @Operation(summary = "Cập nhật hạng phòng & giá gốc")
    @PutMapping("/room-types/{roomTypeId}")
    public ResponseEntity<ApiResponse<RoomTypeResponse>> updateRoomType(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomTypeId,
            @Valid @RequestBody RoomTypeRequest request,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật hạng phòng thành công",
                homestayService.updateRoomType(currentUser, roomTypeId, request, httpRequest)));
    }

    @Operation(summary = "Xóa hạng phòng")
    @DeleteMapping("/room-types/{roomTypeId}")
    public ResponseEntity<ApiResponse<Void>> deleteRoomType(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomTypeId,
            HttpServletRequest httpRequest
    ) {
        homestayService.deleteRoomType(currentUser, roomTypeId, httpRequest);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa hạng phòng", null));
    }

    @Operation(summary = "Thêm phòng vật lý (Room) vào hạng phòng")
    @PostMapping("/room-types/{roomTypeId}/rooms")
    public ResponseEntity<ApiResponse<RoomResponse>> createRoom(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomTypeId,
            @Valid @RequestBody RoomRequest request,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Thêm phòng thành công",
                        homestayService.createRoom(currentUser, roomTypeId, request, httpRequest)));
    }

    @Operation(summary = "Cập nhật phòng vật lý (mã phòng, bật/tắt hoạt động)")
    @PutMapping("/rooms/{roomId}")
    public ResponseEntity<ApiResponse<RoomResponse>> updateRoom(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomId,
            @Valid @RequestBody RoomRequest request,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật phòng thành công",
                homestayService.updateRoom(currentUser, roomId, request, httpRequest)));
    }

    @Operation(summary = "Xóa phòng vật lý")
    @DeleteMapping("/rooms/{roomId}")
    public ResponseEntity<ApiResponse<Void>> deleteRoom(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomId,
            HttpServletRequest httpRequest
    ) {
        homestayService.deleteRoom(currentUser, roomId, httpRequest);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa phòng", null));
    }

    @Operation(summary = "Xem lịch chi tiết phòng (có mã đơn và lý do khóa)")
    @GetMapping("/rooms/{roomId}/calendar")
    public ResponseEntity<ApiResponse<List<RoomCalendarDayResponse>>> getRoomCalendar(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                homestayService.getHostRoomCalendar(currentUser, roomId, fromDate, toDate, httpRequest)));
    }

    @Operation(summary = "Khóa lịch thủ công theo ngày / khoảng ngày (khách ngoài, bảo trì)")
    @PostMapping("/rooms/{roomId}/locks")
    public ResponseEntity<ApiResponse<List<RoomLockResponse>>> lockRoom(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomId,
            @Valid @RequestBody RoomLockRequest request,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Đã khóa lịch phòng",
                        homestayService.lockRoomDates(currentUser, roomId, request, httpRequest)));
    }

    @Operation(summary = "Mở khóa lịch phòng theo ngày")
    @DeleteMapping("/rooms/{roomId}/locks")
    public ResponseEntity<ApiResponse<Void>> unlockRoom(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long roomId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate lockDate,
            HttpServletRequest httpRequest
    ) {
        homestayService.unlockRoomDate(currentUser, roomId, lockDate, httpRequest);
        return ResponseEntity.ok(ApiResponse.ok("Đã mở khóa ngày " + lockDate, null));
    }

    @Operation(summary = "Xem toàn bộ lịch khóa thủ công của 01 Homestay")
    @GetMapping("/homestays/{homestayId}/locks")
    public ResponseEntity<ApiResponse<List<RoomLockResponse>>> listHomestayLocks(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long homestayId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                homestayService.listHomestayLocks(currentUser, homestayId, fromDate, toDate, httpRequest)));
    }
}
