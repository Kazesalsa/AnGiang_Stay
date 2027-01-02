package com.angiangstay.module.booking.controller;

import com.angiangstay.common.enums.BookingStatus;
import com.angiangstay.common.response.*;
import com.angiangstay.common.security.ClientIpResolver;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.module.booking.dto.BookingDtos.*;
import com.angiangstay.module.booking.service.BookingHoldService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class BookingController {

    private static final Sort NEWEST = Sort.by(Sort.Direction.DESC, "createdAt").and(
        Sort.by(Sort.Direction.DESC, "id")
    );
    private final BookingHoldService service;

    @PostMapping("/api/v1/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<BookingResponse> createBooking(
        @AuthenticationPrincipal CustomUserDetails u,
        @Valid @RequestBody CreateBookingRequest r,
        HttpServletRequest httpReq
    ) {
        return ApiResponse.ok(
            "Giữ chỗ thành công trong 15 phút, vui lòng thanh toán",
            service.createBookingHold(u, r, ClientIpResolver.resolve(httpReq))
        );
    }

    @GetMapping("/api/v1/bookings/me")
    public ApiResponse<PageResponse<BookingResponse>> myBookings(
        @AuthenticationPrincipal CustomUserDetails u,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return ApiResponse.ok(service.listMyBookings(u, PageResponse.pageable(page, size, Sort.unsorted())));
    }

    @GetMapping("/api/v1/bookings/{id}")
    public ApiResponse<BookingResponse> getDetail(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id
    ) {
        return ApiResponse.ok(service.getBookingDetail(u, id));
    }

    @PostMapping("/api/v1/bookings/{id}/cancel")
    public ApiResponse<BookingResponse> cancelBooking(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id,
        HttpServletRequest httpReq
    ) {
        return ApiResponse.ok(
            "Đã hủy đơn đặt phòng",
            service.cancelBooking(u, id, ClientIpResolver.resolve(httpReq))
        );
    }

    @GetMapping("/api/v1/host/bookings")
    public ApiResponse<PageResponse<BookingResponse>> listHostBookings(
        @AuthenticationPrincipal CustomUserDetails u,
        @RequestParam(required = false) BookingStatus status,
        @RequestParam(required = false) String q,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return ApiResponse.ok(
            service.listHostBookings(u, status, q, PageResponse.pageable(page, size, NEWEST))
        );
    }

    @PostMapping("/api/v1/host/bookings/{id}/check-in")
    public ApiResponse<BookingResponse> checkIn(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id
    ) {
        return ApiResponse.ok("Xác nhận Check-in thành công", service.checkIn(u, id));
    }

    @PostMapping("/api/v1/host/bookings/{id}/check-out")
    public ApiResponse<BookingResponse> checkOut(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id
    ) {
        return ApiResponse.ok(
            "Xác nhận Check-out thành công, đã tạo đối soát 85/15",
            service.checkOut(u, id)
        );
    }

    @PostMapping("/api/v1/host/bookings/{id}/no-show")
    public ApiResponse<BookingResponse> markNoShow(
        @AuthenticationPrincipal CustomUserDetails u,
        @PathVariable Long id
    ) {
        return ApiResponse.ok("Đã ghi nhận No-show và mở khóa lịch phòng", service.markNoShow(u, id));
    }
}
