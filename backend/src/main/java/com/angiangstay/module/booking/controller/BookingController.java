package com.angiangstay.module.booking.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.booking.dto.BookingResponse;
import com.angiangstay.module.booking.dto.CreateBookingRequest;
import com.angiangstay.module.booking.service.BookingHoldService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class BookingController {

    private final BookingHoldService bookingHoldService;

    // --- CUSTOMER ---

    @PostMapping("/api/v1/bookings")
    public ResponseEntity<ApiResponse<BookingResponse>> createBooking(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @Valid @RequestBody CreateBookingRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Giữ chỗ thành công trong 15 phút, vui lòng thanh toán",
                        bookingHoldService.createBookingHold(currentUser, request)));
    }

    @GetMapping("/api/v1/bookings/me")
    public ResponseEntity<ApiResponse<PageResponse<BookingResponse>>> myBookings(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 100));
        return ResponseEntity.ok(ApiResponse.ok(bookingHoldService.listMyBookings(currentUser, pageable)));
    }

    @GetMapping("/api/v1/bookings/{bookingId}")
    public ResponseEntity<ApiResponse<BookingResponse>> getDetail(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(bookingHoldService.getBookingDetail(currentUser, bookingId)));
    }

    @PostMapping("/api/v1/bookings/{bookingId}/cancel")
    public ResponseEntity<ApiResponse<BookingResponse>> cancelBooking(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Đã hủy đơn đặt phòng",
                bookingHoldService.cancelBooking(currentUser, bookingId)));
    }

    // --- HOST ---

    @GetMapping("/api/v1/host/bookings")
    public ResponseEntity<ApiResponse<PageResponse<BookingResponse>>> listHostBookings(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 100));
        return ResponseEntity.ok(ApiResponse.ok(bookingHoldService.listHostBookings(currentUser, pageable)));
    }

    @PostMapping("/api/v1/host/bookings/{bookingId}/check-in")
    public ResponseEntity<ApiResponse<BookingResponse>> checkIn(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Xác nhận Check-in thành công",
                bookingHoldService.checkIn(currentUser, bookingId)));
    }

    @PostMapping("/api/v1/host/bookings/{bookingId}/check-out")
    public ResponseEntity<ApiResponse<BookingResponse>> checkOut(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Xác nhận Check-out thành công, đã tạo đối soát 85/15",
                bookingHoldService.checkOut(currentUser, bookingId)));
    }

    @PostMapping("/api/v1/host/bookings/{bookingId}/no-show")
    public ResponseEntity<ApiResponse<BookingResponse>> markNoShow(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Đã ghi nhận No-show và mở khóa lịch phòng",
                bookingHoldService.markNoShow(currentUser, bookingId)));
    }
}
