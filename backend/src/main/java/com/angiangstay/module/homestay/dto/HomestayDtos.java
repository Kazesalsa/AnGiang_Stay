package com.angiangstay.module.homestay.dto;

import com.angiangstay.common.enums.ApprovalStatus;
import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.module.experience.dto.ExperienceResponse;
import com.angiangstay.module.homestay.entity.Room;
import com.angiangstay.module.homestay.entity.RoomLock;
import com.angiangstay.module.homestay.entity.RoomType;
import com.angiangstay.module.zone.dto.AttractionResponse;
import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class HomestayDtos {

    private HomestayDtos() {}

    /** Image URL: empty, http(s)://..., or a site-relative path (no protocol-relative //, no javascript:/data:). */
    public static final String URL_RE = "^$|^(https?://[^\\s<>\"']+|/(?![/\\\\])[^\\s<>\"']*)$";
    public static final String URL_MSG = "URL ảnh chỉ được bắt đầu bằng http://, https:// hoặc /";

    public record HomestayRequest(
        @NotNull(message = "Phân khu không được để trống") Long zoneId,
        @NotBlank(message = "Tên Homestay không được để trống")
        @Size(max = 180, message = "Tên Homestay tối đa 180 ký tự")
        String name,
        @Size(max = 180, message = "Slug tối đa 180 ký tự") String slug,
        @NotNull(message = "Vĩ độ không được để trống")
        @DecimalMin(value = "-90.0", message = "Vĩ độ phải từ -90 đến 90")
        @DecimalMax(value = "90.0", message = "Vĩ độ phải từ -90 đến 90")
        BigDecimal lat,
        @NotNull(message = "Kinh độ không được để trống")
        @DecimalMin(value = "-180.0", message = "Kinh độ phải từ -180 đến 180")
        @DecimalMax(value = "180.0", message = "Kinh độ phải từ -180 đến 180")
        BigDecimal lng,
        @Size(max = 255, message = "Địa chỉ tối đa 255 ký tự") String address,
        @Size(max = 5000, message = "Mô tả tối đa 5000 ký tự") String description,
        @Size(max = 2048, message = "URL ảnh đại diện tối đa 2048 ký tự")
        @Pattern(regexp = URL_RE, message = URL_MSG)
        String thumbnailUrl,
        @Size(max = 12, message = "Tối đa 12 ảnh trong thư viện")
        List<@Size(max = 2048, message = "URL ảnh tối đa 2048 ký tự") @Pattern(
            regexp = URL_RE,
            message = URL_MSG
        ) String> galleryUrls
    ) {}

    public record RoomTypeRequest(
        @NotBlank(message = "Tên hạng phòng không được để trống")
        @Size(max = 120, message = "Tên hạng phòng tối đa 120 ký tự")
        String name,
        @NotNull(message = "Giá gốc mỗi đêm không được để trống")
        @DecimalMin(value = "1000.00", message = "Giá gốc phải lớn hơn hoặc bằng 1.000 VNĐ")
        @DecimalMax(value = "1000000000", message = "Giá gốc quá lớn")
        BigDecimal basePrice,
        @NotNull(message = "Số khách tối đa không được để trống")
        @Min(value = 1, message = "Số khách tối đa phải >= 1")
        @Max(value = 30, message = "Số khách tối đa phải <= 30")
        Integer maxGuests,
        @Size(max = 2000, message = "Mô tả tiện nghi tối đa 2000 ký tự") String amenities
    ) {}

    public record RoomRequest(
        @NotBlank(message = "Mã phòng không được để trống")
        @Size(max = 30, message = "Mã phòng tối đa 30 ký tự")
        String roomCode,
        Boolean isActive
    ) {}

    public record RoomLockRequest(
        @NotNull(message = "Ngày bắt đầu khóa không được để trống") LocalDate startDate,
        LocalDate endDate,
        @NotBlank(message = "Lý do khóa lịch không được để trống")
        @Size(max = 200, message = "Lý do khóa lịch tối đa 200 ký tự")
        String reason
    ) {}

    public record RoomResponse(
        Long id,
        Long roomTypeId,
        String roomTypeName,
        String roomCode,
        Boolean isActive,
        Boolean available,
        LocalDateTime createdAt
    ) {
        public static RoomResponse from(Room r, Boolean available) {
            return new RoomResponse(
                r.getId(),
                r.getRoomType().getId(),
                r.getRoomType().getName(),
                r.getRoomCode(),
                r.getIsActive(),
                available,
                r.getCreatedAt()
            );
        }
    }

    public record RoomTypeResponse(
        Long id,
        Long homestayId,
        String name,
        BigDecimal basePrice,
        Integer maxGuests,
        String amenities,
        List<RoomResponse> rooms
    ) {
        public static RoomTypeResponse from(RoomType t, List<RoomResponse> rooms) {
            return new RoomTypeResponse(
                t.getId(),
                t.getHomestay().getId(),
                t.getName(),
                t.getBasePrice(),
                t.getMaxGuests(),
                t.getAmenities(),
                rooms
            );
        }
    }

    public record RoomLockResponse(
        Long id,
        Long roomId,
        String roomCode,
        LocalDate lockDate,
        String reason,
        Long lockedById,
        String lockedByName
    ) {
        public static RoomLockResponse from(RoomLock l) {
            return new RoomLockResponse(
                l.getId(),
                l.getRoom().getId(),
                l.getRoom().getRoomCode(),
                l.getLockDate(),
                l.getReason(),
                l.getLockedBy().getId(),
                l.getLockedBy().getFullName()
            );
        }
    }

    /** status: AVAILABLE | PENDING_HOLD | BOOKED | LOCKED */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record RoomCalendarDayResponse(LocalDate date, String status, String lockReason) {}

    public record HomestaySummaryResponse(
        Long id,
        String name,
        String slug,
        Long zoneId,
        ZoneCode zoneCode,
        String zoneName,
        Long hostId,
        String hostName,
        BigDecimal lat,
        BigDecimal lng,
        ApprovalStatus approvalStatus,
        BigDecimal avgRating,
        Integer reviewCount,
        BigDecimal minBasePrice,
        Integer maxGuests,
        Integer totalActiveRooms,
        Integer availableRoomCount,
        String address,
        String description,
        String thumbnailUrl,
        List<String> galleryUrls
    ) {}

    public record HomestayDetailResponse(
        Long id,
        String name,
        String slug,
        Long zoneId,
        ZoneCode zoneCode,
        String zoneName,
        Long hostId,
        String hostName,
        BigDecimal lat,
        BigDecimal lng,
        ApprovalStatus approvalStatus,
        BigDecimal avgRating,
        Integer reviewCount,
        String address,
        String description,
        String thumbnailUrl,
        List<String> galleryUrls,
        List<RoomTypeResponse> roomTypes,
        List<AttractionResponse> nearbyAttractions,
        List<ExperienceResponse> nearbyExperiences
    ) {}
}
