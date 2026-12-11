package com.angiangstay.module.homestay.controller;

import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.response.ApiResponse;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.module.homestay.dto.HomestayDetailResponse;
import com.angiangstay.module.homestay.dto.HomestaySummaryResponse;
import com.angiangstay.module.homestay.dto.RoomCalendarDayResponse;
import com.angiangstay.module.homestay.service.HomestayService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Tag(name = "Public - Homestays & Availability", description = "Tìm kiếm đa tiêu chí, chi tiết SEO, lịch phòng trống cho Guest & Customer")
@RestController
@RequestMapping("/api/v1/public")
@RequiredArgsConstructor
public class PublicHomestayController {

    private final HomestayService homestayService;

    @Operation(summary = "Tìm kiếm và lọc Homestay đa tiêu chí (phân khu, từ khóa, ngày trống, số khách, khoảng giá)")
    @GetMapping("/homestays")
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

    @Operation(summary = "Chi tiết Homestay theo slug chuẩn SEO (kèm hạng phòng, điểm GPS gần nhất Haversine & tour bản địa)")
    @GetMapping("/homestays/slug/{slug}")
    public ResponseEntity<ApiResponse<HomestayDetailResponse>> getBySlug(
            @PathVariable String slug,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkIn,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkOut
    ) {
        return ResponseEntity.ok(ApiResponse.ok(homestayService.getPublicHomestayBySlug(slug, checkIn, checkOut)));
    }

    @Operation(summary = "Chi tiết Homestay theo ID")
    @GetMapping("/homestays/{id}")
    public ResponseEntity<ApiResponse<HomestayDetailResponse>> getById(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkIn,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate checkOut
    ) {
        return ResponseEntity.ok(ApiResponse.ok(homestayService.getPublicHomestayById(id, checkIn, checkOut)));
    }

    @Operation(summary = "Xem lịch phòng trống từng ngày (AVAILABLE / PENDING_HOLD / BOOKED / LOCKED)")
    @GetMapping("/rooms/{roomId}/calendar")
    public ResponseEntity<ApiResponse<List<RoomCalendarDayResponse>>> getRoomCalendar(
            @PathVariable Long roomId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate
    ) {
        return ResponseEntity.ok(ApiResponse.ok(homestayService.getRoomCalendar(roomId, fromDate, toDate, false)));
    }
}
