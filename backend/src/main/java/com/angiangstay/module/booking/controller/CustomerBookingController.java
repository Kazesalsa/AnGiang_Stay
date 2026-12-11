package com.angiangstay.module.booking.controller;

import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.booking.dto.BookingResponse;
import com.angiangstay.module.booking.dto.CreateBookingRequest;
import com.angiangstay.module.booking.service.BookingHoldService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;

@Tag(name = "Bookings - Customer", description = "Khách hàng tạo giữ chỗ 15p, xem lịch sử đơn và hủy phòng hoàn tiền tự động")
@RestController
@RequestMapping("/api/v1/bookings")
@RequiredArgsConstructor
public class CustomerBookingController {

    private final BookingHoldService bookingHoldService;

    @Operation(summary = "Tạo đơn giữ chỗ 15 phút (PENDING_HOLD) + chống trùng lịch DB + Price Snapshot")
    @PostMapping
    public ResponseEntity<ApiResponse<BookingResponse>> createBooking(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @Valid @RequestBody CreateBookingRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Giữ chỗ thành công trong 15 phút, vui lòng thanh toán",
                        bookingHoldService.createBookingHold(currentUser, request)));
    }

    @Operation(summary = "Danh sách đơn đặt phòng của khách hàng đang đăng nhập")
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<PageResponse<BookingResponse>>> myBookings(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 100));
        return ResponseEntity.ok(ApiResponse.ok(bookingHoldService.listMyBookings(currentUser, pageable)));
    }

    @Operation(summary = "Xem chi tiết 01 đơn đặt phòng (kiểm tra Ownership)")
    @GetMapping("/{bookingId}")
    public ResponseEntity<ApiResponse<BookingResponse>> getDetail(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok(bookingHoldService.getBookingDetail(currentUser, bookingId, httpRequest)));
    }

    @Operation(summary = "Hủy phòng và tự động tính hoàn tiền (80% / 50% / 0% so với mốc 14:00 ngày check-in)")
    @PostMapping("/{bookingId}/cancel")
    public ResponseEntity<ApiResponse<BookingResponse>> cancelBooking(
            @AuthenticationPrincipal CustomUserDetails currentUser,
            @PathVariable Long bookingId,
            @RequestParam(required = false) BigDecimal experienceRefundRate,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Đã hủy đơn đặt phòng",
                bookingHoldService.cancelBooking(currentUser, bookingId, experienceRefundRate, httpRequest)));
    }
}
