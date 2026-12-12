package com.angiangstay.module.booking.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.booking.dto.BookingResponse;
import com.angiangstay.module.booking.service.BookingHoldService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Host - Booking Operations", description = "Host quản lý đơn, danh sách đến/đi, xác nhận Check-in, Check-out và No-show")
@RestController
@RequestMapping("/api/v1/host/bookings")
@PreAuthorize("hasAnyRole('HOST', 'ADMIN')")
@RequiredArgsConstructor
public class HostBookingController {

    private final BookingHoldService bookingHoldService;

    @Operation(summary = "Danh sách đơn đặt phòng thuộc các Homestay của Host")
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<BookingResponse>>> listBookings(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 100));
        return ResponseEntity.ok(ApiResponse.ok(bookingHoldService.listHostBookings(currentUser, pageable)));
    }

    @Operation(summary = "Danh sách khách đến và đi trong ngày hôm nay (UTC+7)")
    @GetMapping("/today")
    public ResponseEntity<ApiResponse<List<BookingResponse>>> todayArrivalsAndDepartures(
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        return ResponseEntity.ok(ApiResponse.ok(bookingHoldService.listHostTodayBookings(currentUser)));
    }

    @Operation(summary = "Tra cứu nhanh đơn theo mã đơn / quét QR (kiểm tra Ownership)")
    @GetMapping("/lookup")
    public ResponseEntity<ApiResponse<BookingResponse>> lookupByCode(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @RequestParam String bookingCode,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok(bookingHoldService.lookupByBookingCode(currentUser, bookingCode, httpRequest)));
    }

    @Operation(summary = "Host xác nhận Check-in cho khách (đơn CONFIRMED)")
    @PostMapping("/{bookingId}/check-in")
    public ResponseEntity<ApiResponse<BookingResponse>> checkIn(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Xác nhận Check-in thành công",
                bookingHoldService.checkIn(currentUser, bookingId, httpRequest)));
    }

    @Operation(summary = "Host xác nhận Check-out -> đơn chuyển COMPLETED và kích hoạt đối soát Escrow 85/15")
    @PostMapping("/{bookingId}/check-out")
    public ResponseEntity<ApiResponse<BookingResponse>> checkOut(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Xác nhận Check-out thành công, đã tạo đối soát 85/15",
                bookingHoldService.checkOut(currentUser, bookingId, httpRequest)));
    }

    @Operation(summary = "Host ghi nhận khách không đến (No-show, chỉ cho phép sau 22:00 UTC+7 ngày check-in)")
    @PostMapping("/{bookingId}/no-show")
    public ResponseEntity<ApiResponse<BookingResponse>> markNoShow(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Đã ghi nhận No-show và mở khóa lịch phòng",
                bookingHoldService.markNoShow(currentUser, bookingId, httpRequest)));
    }
}
