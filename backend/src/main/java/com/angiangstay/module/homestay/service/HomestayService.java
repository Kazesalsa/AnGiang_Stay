package com.angiangstay.module.homestay.service;

import com.angiangstay.common.enums.ApprovalStatus;
import com.angiangstay.common.enums.BookingStatus;
import com.angiangstay.common.enums.Role;
import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.exception.BookingConflictException;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.exception.UnauthorizedAccessException;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.common.util.SlugUtil;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.repository.UserRepository;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.booking.repository.BookingRepository;
import com.angiangstay.module.experience.service.ExperienceService;
import com.angiangstay.module.homestay.dto.HomestayDtos.*;
import com.angiangstay.module.homestay.entity.Homestay;
import com.angiangstay.module.homestay.entity.Room;
import com.angiangstay.module.homestay.entity.RoomLock;
import com.angiangstay.module.homestay.entity.RoomType;
import com.angiangstay.module.homestay.repository.HomestayRepository;
import com.angiangstay.module.homestay.repository.RoomLockRepository;
import com.angiangstay.module.homestay.repository.RoomRepository;
import com.angiangstay.module.homestay.repository.RoomTypeRepository;
import com.angiangstay.module.zone.entity.Zone;
import com.angiangstay.module.zone.repository.ZoneRepository;
import com.angiangstay.module.zone.service.ZoneService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class HomestayService {

    public static final List<BookingStatus> BLOCKING_BOOKING_STATUSES = List.of(
        BookingStatus.PENDING_HOLD,
        BookingStatus.CONFIRMED,
        BookingStatus.COMPLETED
    );
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final TypeReference<List<String>> STRING_LIST = new TypeReference<>() {};

    private final HomestayRepository homestayRepository;
    private final RoomTypeRepository roomTypeRepository;
    private final RoomRepository roomRepository;
    private final RoomLockRepository roomLockRepository;
    private final BookingRepository bookingRepository;
    private final ZoneRepository zoneRepository;
    private final UserRepository userRepository;
    private final ZoneService zoneService;
    private final ExperienceService experienceService;

    @Transactional(readOnly = true)
    public PageResponse<HomestaySummaryResponse> searchPublicHomestays(
        ZoneCode zoneCode,
        String keyword,
        LocalDate checkIn,
        LocalDate checkOut,
        Integer guests,
        BigDecimal minPrice,
        BigDecimal maxPrice,
        String sort,
        int page,
        int size
    ) {
        validateDateRange(checkIn, checkOut);
        boolean checkAvailability = checkIn != null;
        String kw =
            keyword != null && !keyword.isBlank()
                ? keyword.trim().substring(0, Math.min(keyword.trim().length(), 100)).toLowerCase(Locale.ROOT)
                : null;

        List<HomestaySummaryResponse> matched = new ArrayList<>();
        for (Homestay h : homestayRepository.findAll(Sort.by(Sort.Direction.DESC, "avgRating", "id"))) {
            if (
                h.getApprovalStatus() != ApprovalStatus.APPROVED ||
                (zoneCode != null && h.getZone().getCode() != zoneCode) ||
                (kw != null &&
                    !(
                        h.getName().toLowerCase(Locale.ROOT).contains(kw) ||
                        h.getSlug().toLowerCase(Locale.ROOT).contains(kw) ||
                        h.getZone().getName().toLowerCase(Locale.ROOT).contains(kw)
                    ))
            ) {
                continue;
            }
            // Homestays without any room type stay hidden; a newly added room type makes it visible once APPROVED.
            List<RoomType> types = roomTypeRepository
                .findByHomestay_Id(h.getId())
                .stream()
                .filter(rt -> guests == null || rt.getMaxGuests() >= guests)
                .filter(rt -> minPrice == null || rt.getBasePrice().compareTo(minPrice) >= 0)
                .filter(rt -> maxPrice == null || rt.getBasePrice().compareTo(maxPrice) <= 0)
                .toList();
            if (types.isEmpty()) {
                continue;
            }
            List<Room> activeRooms = roomRepository.findByRoomType_Homestay_IdAndIsActiveTrue(h.getId());
            Integer available = null;
            if (checkAvailability) {
                Set<Long> typeIds = new HashSet<>();
                types.forEach(rt -> typeIds.add(rt.getId()));
                int count = (int) activeRooms
                    .stream()
                    .filter(r -> typeIds.contains(r.getRoomType().getId()))
                    .filter(r -> isRoomAvailable(r.getId(), checkIn, checkOut))
                    .count();
                if (count == 0) {
                    continue;
                }
                available = count;
            }
            matched.add(summary(h, types, activeRooms.size(), available));
        }

        matched.sort(resolvePublicSort(sort));

        int safeSize = Math.max(1, Math.min(size, 50));
        int safePage = Math.max(0, page);
        int total = matched.size();
        int totalPages = (total + safeSize - 1) / safeSize;
        int from = (int) Math.min((long) safePage * safeSize, total);
        return PageResponse.<HomestaySummaryResponse>builder()
            .content(matched.subList(from, Math.min(from + safeSize, total)))
            .page(safePage)
            .size(safeSize)
            .totalElements(total)
            .totalPages(totalPages)
            .last(safePage + 1 >= totalPages)
            .build();
    }

    @Transactional(readOnly = true)
    public HomestayDetailResponse getPublicHomestayBySlug(
        String slug,
        LocalDate checkIn,
        LocalDate checkOut
    ) {
        Homestay h = homestayRepository
            .findBySlug(slug)
            .filter(x -> x.getApprovalStatus() == ApprovalStatus.APPROVED)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy Homestay"));
        return detail(h, checkIn, checkOut, true);
    }

    @Transactional(readOnly = true)
    public List<RoomCalendarDayResponse> getRoomCalendar(Long roomId, LocalDate fromDate, LocalDate toDate) {
        Room room = findRoom(roomId);
        LocalDate start = fromDate != null ? fromDate : LocalDate.now();
        LocalDate end = toDate != null ? toDate : start.plusDays(30);
        if (end.isBefore(start) || ChronoUnit.DAYS.between(start, end) > 90) {
            throw new BusinessException(
                "INVALID_DATE_RANGE",
                "Khoảng ngày xem lịch không hợp lệ (tối đa 90 ngày)"
            );
        }
        List<Booking> bookings = bookingRepository.findActiveBookingsInRange(
            room.getId(),
            BLOCKING_BOOKING_STATUSES,
            start,
            end.plusDays(1)
        );
        Map<LocalDate, RoomLock> locks = new HashMap<>();
        roomLockRepository
            .findByRoom_IdAndLockDateBetweenOrderByLockDateAsc(roomId, start, end)
            .forEach(l -> locks.put(l.getLockDate(), l));

        List<RoomCalendarDayResponse> calendar = new ArrayList<>();
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            final LocalDate day = d;
            RoomLock lock = locks.get(day);
            if (lock != null) {
                calendar.add(new RoomCalendarDayResponse(day, "LOCKED", lock.getReason()));
                continue;
            }
            String status = bookings
                .stream()
                .filter(b -> !day.isBefore(b.getCheckIn()) && day.isBefore(b.getCheckOut()))
                .findFirst()
                .map(b -> b.getStatus() == BookingStatus.PENDING_HOLD ? "PENDING_HOLD" : "BOOKED")
                .orElse("AVAILABLE");
            calendar.add(new RoomCalendarDayResponse(day, status, null));
        }
        return calendar;
    }

    public boolean isRoomAvailable(Long roomId, LocalDate checkIn, LocalDate checkOut) {
        return (
            !bookingRepository.hasOverlappingBooking(roomId, BLOCKING_BOOKING_STATUSES, checkIn, checkOut) &&
            !roomLockRepository.existsByRoom_IdAndLockDateGreaterThanEqualAndLockDateLessThan(
                roomId,
                checkIn,
                checkOut
            )
        );
    }

    @Transactional(readOnly = true)
    public List<HomestaySummaryResponse> listHostHomestays(CustomUserDetails user) {
        return homestayRepository
            .findByHost_IdOrderByIdDesc(user.getId())
            .stream()
            .map(this::summary)
            .toList();
    }

    @Transactional(readOnly = true)
    public HomestayDetailResponse getHostHomestayDetail(CustomUserDetails user, Long homestayId) {
        return detail(owned(user, findHomestay(homestayId)), null, null, false);
    }

    @Transactional
    public HomestaySummaryResponse createHomestay(CustomUserDetails user, HomestayRequest req) {
        User host = userRepository
            .findById(user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản Host"));
        Homestay h = Homestay.builder()
            .host(host)
            .approvalStatus(user.getRole() == Role.ADMIN ? ApprovalStatus.APPROVED : ApprovalStatus.DRAFT)
            .build();
        apply(h, req, null);
        return summary(homestayRepository.save(h));
    }

    @Transactional
    public HomestaySummaryResponse submitHomestayForApproval(CustomUserDetails user, Long homestayId) {
        Homestay h = owned(user, findHomestay(homestayId));
        if (h.getApprovalStatus() == ApprovalStatus.APPROVED) {
            throw new BusinessException("ALREADY_APPROVED", "Homestay này đã được duyệt");
        }
        if (h.getApprovalStatus() == ApprovalStatus.PENDING) {
            throw new BusinessException("ALREADY_PENDING", "Homestay này đang ở trạng thái chờ duyệt");
        }
        assertReadyForApproval(h);
        h.setApprovalStatus(ApprovalStatus.PENDING);
        return summary(homestayRepository.save(h));
    }

    @Transactional
    public HomestaySummaryResponse updateHomestay(
        CustomUserDetails user,
        Long homestayId,
        HomestayRequest req
    ) {
        Homestay h = owned(user, findHomestay(homestayId));
        apply(h, req, h.getSlug());
        return summary(homestayRepository.save(h));
    }

    @Transactional
    public RoomTypeResponse createRoomType(CustomUserDetails user, Long homestayId, RoomTypeRequest req) {
        Homestay h = owned(user, findHomestay(homestayId));
        RoomType t = roomTypeRepository.save(fill(RoomType.builder().homestay(h).build(), req));
        return RoomTypeResponse.from(t, List.of());
    }

    @Transactional
    public RoomTypeResponse updateRoomType(CustomUserDetails user, Long roomTypeId, RoomTypeRequest req) {
        RoomType t = roomTypeRepository.save(fill(ownedType(user, roomTypeId), req));
        return RoomTypeResponse.from(
            t,
            roomRepository
                .findByRoomType_IdOrderByRoomCodeAsc(t.getId())
                .stream()
                .map(r -> RoomResponse.from(r, null))
                .toList()
        );
    }

    @Transactional
    public void deleteRoomType(CustomUserDetails user, Long roomTypeId) {
        RoomType t = ownedType(user, roomTypeId);
        if (roomRepository.typeHasBookings(roomTypeId)) {
            throw new BusinessException(
                HttpStatus.CONFLICT,
                "ROOM_TYPE_HAS_BOOKINGS",
                "Hạng phòng đã có đơn đặt phòng nên không thể xóa; hãy ngưng kích hoạt các phòng thay thế"
            );
        }
        roomTypeRepository.delete(t);
    }

    @Transactional
    public RoomResponse createRoom(CustomUserDetails user, Long roomTypeId, RoomRequest req) {
        RoomType t = ownedType(user, roomTypeId);
        String code = roomCode(req.roomCode());
        if (roomRepository.existsByRoomType_IdAndRoomCodeIgnoreCase(roomTypeId, code)) {
            throw codeExists(code);
        }
        return RoomResponse.from(
            roomRepository.save(
                Room.builder()
                    .roomType(t)
                    .roomCode(code)
                    .isActive(req.isActive() == null || req.isActive())
                    .build()
            ),
            null
        );
    }

    @Transactional
    public RoomResponse updateRoom(CustomUserDetails user, Long roomId, RoomRequest req) {
        Room room = ownedRoom(user, roomId);
        String code = roomCode(req.roomCode());
        if (
            !room.getRoomCode().equalsIgnoreCase(code) &&
            roomRepository.existsByRoomType_IdAndRoomCodeIgnoreCase(room.getRoomType().getId(), code)
        ) {
            throw codeExists(code);
        }
        room.setRoomCode(code);
        if (req.isActive() != null) {
            room.setIsActive(req.isActive());
        }
        return RoomResponse.from(roomRepository.save(room), null);
    }

    @Transactional
    public void deleteRoom(CustomUserDetails user, Long roomId) {
        Room room = ownedRoom(user, roomId);
        if (roomRepository.hasBookings(roomId)) {
            throw new BusinessException(
                HttpStatus.CONFLICT,
                "ROOM_HAS_BOOKINGS",
                "Phòng đã có đơn đặt phòng nên không thể xóa; hãy ngưng kích hoạt phòng thay thế"
            );
        }
        roomRepository.delete(room);
    }

    @Transactional
    public List<RoomLockResponse> lockRoomDates(CustomUserDetails user, Long roomId, RoomLockRequest req) {
        Room room = ownedRoom(user, roomId);
        LocalDate start = req.startDate();
        LocalDate end = req.endDate() != null ? req.endDate() : start;
        if (end.isBefore(start) || ChronoUnit.DAYS.between(start, end) > 60) {
            throw new BusinessException(
                "INVALID_DATE_RANGE",
                "Khoảng ngày khóa lịch không hợp lệ (tối đa 60 ngày)"
            );
        }
        if (
            bookingRepository.hasOverlappingBooking(roomId, BLOCKING_BOOKING_STATUSES, start, end.plusDays(1))
        ) {
            throw new BookingConflictException(
                "Không thể khóa phòng vì đã có đơn đặt phòng trùng trong khoảng ngày này"
            );
        }
        User locker = userRepository
            .findById(user.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        List<RoomLockResponse> result = new ArrayList<>();
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            final LocalDate date = d;
            RoomLock lock = roomLockRepository
                .findByRoom_IdAndLockDate(roomId, date)
                .orElseGet(() -> RoomLock.builder().room(room).lockDate(date).build());
            lock.setReason(req.reason().trim());
            lock.setLockedBy(locker);
            result.add(RoomLockResponse.from(roomLockRepository.save(lock)));
        }
        return result;
    }

    @Transactional
    public void unlockRoomDate(CustomUserDetails user, Long roomId, LocalDate lockDate) {
        ownedRoom(user, roomId);
        roomLockRepository.delete(
            roomLockRepository
                .findByRoom_IdAndLockDate(roomId, lockDate)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lịch khóa ngày " + lockDate))
        );
    }

    @Transactional(readOnly = true)
    public PageResponse<HomestaySummaryResponse> listAdminHomestays(
        ApprovalStatus status,
        ZoneCode zoneCode,
        String keyword,
        Pageable pageable
    ) {
        String kw =
            keyword != null && !keyword.isBlank()
                ? "%" +
                  keyword
                      .trim()
                      .substring(0, Math.min(keyword.trim().length(), 100))
                      .toLowerCase(Locale.ROOT) +
                  "%"
                : "%";
        Page<Homestay> page = homestayRepository.searchAdminHomestays(
            status != null
                ? List.of(status)
                : List.of(ApprovalStatus.PENDING, ApprovalStatus.APPROVED, ApprovalStatus.REJECTED),
            zoneCode != null ? List.of(zoneCode) : List.of(ZoneCode.values()),
            kw,
            pageable
        );
        return PageResponse.from(page.map(this::summary));
    }

    @Transactional(readOnly = true)
    public HomestayDetailResponse getAdminHomestayDetail(Long homestayId) {
        return detail(findHomestay(homestayId), null, null, false);
    }

    @Transactional
    public HomestaySummaryResponse updateApprovalStatus(Long homestayId, ApprovalStatus status) {
        Homestay h = findHomestay(homestayId);
        if (status == ApprovalStatus.APPROVED) {
            assertReadyForApproval(h);
        }
        h.setApprovalStatus(status);
        return summary(homestayRepository.save(h));
    }

    private void assertReadyForApproval(Homestay h) {
        List<String> missing = new ArrayList<>();
        if (h.getName() == null || h.getName().isBlank()) missing.add("tên Homestay");
        if (h.getZone() == null) missing.add("phân khu");
        if (h.getAddress() == null || h.getAddress().isBlank()) missing.add("địa chỉ cụ thể");
        if (h.getDescription() == null || h.getDescription().trim().length() < 30) {
            missing.add("mô tả đầy đủ (tối thiểu 30 ký tự)");
        }
        Set<String> images = new LinkedHashSet<>();
        if (h.getThumbnailUrl() != null && !h.getThumbnailUrl().isBlank()) images.add(h.getThumbnailUrl().trim());
        for (String url : gallery(h.getGalleryUrls())) {
            if (url != null && !url.isBlank()) images.add(url.trim());
        }
        if (images.size() < 5) {
            missing.add("ít nhất 5 ảnh thực tế (hiện có " + images.size() + "/5)");
        }
        List<RoomType> types = roomTypeRepository.findByHomestay_Id(h.getId());
        if (types.isEmpty()) {
            missing.add("ít nhất 1 hạng phòng");
        }
        int activeRooms = roomRepository.findByRoomType_Homestay_IdAndIsActiveTrue(h.getId()).size();
        if (activeRooms < 1) {
            missing.add("ít nhất 1 phòng vật lý đang hoạt động");
        }
        if (!missing.isEmpty()) {
            throw new BusinessException(
                "HOMESTAY_INCOMPLETE",
                "Homestay chưa đủ điều kiện duyệt — còn thiếu: " + String.join(", ", missing)
            );
        }
    }

    private static Comparator<HomestaySummaryResponse> resolvePublicSort(String sort) {
        String key = sort == null ? "rating_desc" : sort.trim().toLowerCase(Locale.ROOT);
        Comparator<HomestaySummaryResponse> byRating = Comparator.comparing(
            HomestaySummaryResponse::avgRating,
            Comparator.nullsLast(Comparator.reverseOrder())
        )
            .thenComparing(HomestaySummaryResponse::reviewCount, Comparator.nullsLast(Comparator.reverseOrder()))
            .thenComparing(HomestaySummaryResponse::id, Comparator.reverseOrder());
        return switch (key) {
            case "price_asc" -> Comparator.comparing(
                HomestaySummaryResponse::minBasePrice,
                Comparator.nullsLast(Comparator.naturalOrder())
            ).thenComparing(byRating);
            case "price_desc" -> Comparator.comparing(
                HomestaySummaryResponse::minBasePrice,
                Comparator.nullsLast(Comparator.reverseOrder())
            ).thenComparing(byRating);
            case "reviews_desc" -> Comparator.comparing(
                HomestaySummaryResponse::reviewCount,
                Comparator.nullsLast(Comparator.reverseOrder())
            ).thenComparing(byRating);
            default -> byRating;
        };
    }

    /** Strict ownership: only the host that owns the homestay (no ADMIN bypass on host routes). */
    private Homestay owned(CustomUserDetails user, Homestay h) {
        if (!h.getHost().getId().equals(user.getId())) {
            throw new UnauthorizedAccessException("Bạn không có quyền thao tác trên Homestay này");
        }
        return h;
    }

    private RoomType ownedType(CustomUserDetails user, Long id) {
        RoomType t = roomTypeRepository
            .findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hạng phòng id=" + id));
        owned(user, t.getHomestay());
        return t;
    }

    private Room ownedRoom(CustomUserDetails user, Long id) {
        Room r = findRoom(id);
        owned(user, r.getRoomType().getHomestay());
        return r;
    }

    private void apply(Homestay h, HomestayRequest req, String currentSlug) {
        Zone zone = zoneRepository
            .findById(req.zoneId())
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + req.zoneId()));
        String name = req.name().trim();
        h.setZone(zone);
        h.setName(name);
        h.setSlug(
            SlugUtil.resolveUniqueSlug(
                req.slug(),
                name,
                currentSlug,
                "homestay",
                homestayRepository::existsBySlug
            )
        );
        h.setLat(req.lat());
        h.setLng(req.lng());
        h.setAddress(text(req.address()));
        h.setDescription(text(req.description()));
        h.setThumbnailUrl(text(req.thumbnailUrl()));
        List<String> gallery =
            req.galleryUrls() == null
                ? List.of()
                : req
                      .galleryUrls()
                      .stream()
                      .filter(Objects::nonNull)
                      .map(String::trim)
                      .filter(s -> !s.isEmpty())
                      .distinct()
                      .toList();
        try {
            h.setGalleryUrls(gallery.isEmpty() ? null : JSON.writeValueAsString(gallery));
        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new BusinessException("INVALID_GALLERY", "Danh sách ảnh không hợp lệ");
        }
    }

    private static String text(String s) {
        String t = s == null ? "" : s.replaceAll("[\\p{Cntrl}&&[^\\n\\t]]", "").trim();
        return t.isEmpty() ? null : t;
    }

    private static RoomType fill(RoomType t, RoomTypeRequest req) {
        t.setName(req.name().trim());
        t.setBasePrice(req.basePrice());
        t.setMaxGuests(req.maxGuests());
        t.setAmenities(text(req.amenities()));
        return t;
    }

    private static String roomCode(String code) {
        return code.trim().toUpperCase(Locale.ROOT);
    }

    private static BusinessException codeExists(String code) {
        return new BusinessException(
            HttpStatus.CONFLICT,
            "ROOM_CODE_EXISTS",
            "Mã phòng " + code + " đã tồn tại"
        );
    }

    private static List<String> gallery(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return JSON.readValue(json, STRING_LIST);
        } catch (java.io.IOException e) {
            return List.of();
        }
    }

    private HomestayDetailResponse detail(
        Homestay h,
        LocalDate checkIn,
        LocalDate checkOut,
        boolean activeRoomsOnly
    ) {
        validateDateRange(checkIn, checkOut);
        boolean check = checkIn != null;
        List<RoomTypeResponse> types = roomTypeRepository
            .findByHomestay_Id(h.getId())
            .stream()
            .map(rt -> {
                List<Room> rooms = activeRoomsOnly
                    ? roomRepository.findByRoomType_IdAndIsActiveTrue(rt.getId())
                    : roomRepository.findByRoomType_IdOrderByRoomCodeAsc(rt.getId());
                return RoomTypeResponse.from(
                    rt,
                    rooms
                        .stream()
                        .map(r ->
                            RoomResponse.from(r, check ? isRoomAvailable(r.getId(), checkIn, checkOut) : null)
                        )
                        .toList()
                );
            })
            .toList();
        Zone z = h.getZone();
        return new HomestayDetailResponse(
            h.getId(),
            h.getName(),
            h.getSlug(),
            z.getId(),
            z.getCode(),
            z.getName(),
            h.getHost().getId(),
            h.getHost().getFullName(),
            h.getLat(),
            h.getLng(),
            h.getApprovalStatus(),
            h.getAvgRating(),
            h.getReviewCount(),
            h.getAddress(),
            h.getDescription(),
            h.getThumbnailUrl(),
            gallery(h.getGalleryUrls()),
            types,
            zoneService.getNearbyAttractions(h.getLat(), h.getLng(), 6),
            experienceService.listPublicExperiences(z.getCode(), null)
        );
    }

    private HomestaySummaryResponse summary(Homestay h) {
        return summary(
            h,
            roomTypeRepository.findByHomestay_Id(h.getId()),
            roomRepository.findByRoomType_Homestay_IdAndIsActiveTrue(h.getId()).size(),
            null
        );
    }

    private HomestaySummaryResponse summary(
        Homestay h,
        List<RoomType> types,
        int activeRooms,
        Integer available
    ) {
        BigDecimal min = types
            .stream()
            .map(RoomType::getBasePrice)
            .min(Comparator.naturalOrder())
            .orElse(null);
        Integer maxGuests = types
            .stream()
            .map(RoomType::getMaxGuests)
            .max(Comparator.naturalOrder())
            .orElse(0);
        Zone z = h.getZone();
        return new HomestaySummaryResponse(
            h.getId(),
            h.getName(),
            h.getSlug(),
            z.getId(),
            z.getCode(),
            z.getName(),
            h.getHost().getId(),
            h.getHost().getFullName(),
            h.getLat(),
            h.getLng(),
            h.getApprovalStatus(),
            h.getAvgRating(),
            h.getReviewCount(),
            min,
            maxGuests,
            activeRooms,
            available,
            h.getAddress(),
            h.getDescription(),
            h.getThumbnailUrl(),
            gallery(h.getGalleryUrls())
        );
    }

    private static void validateDateRange(LocalDate checkIn, LocalDate checkOut) {
        if ((checkIn == null) != (checkOut == null)) {
            throw new BusinessException("INVALID_DATE_RANGE", "Vui lòng truyền đủ cả checkIn và checkOut");
        }
        if (checkIn != null && !checkOut.isAfter(checkIn)) {
            throw new BusinessException("INVALID_DATE_RANGE", "Ngày trả phòng phải sau ngày nhận phòng");
        }
    }

    private Homestay findHomestay(Long id) {
        return homestayRepository
            .findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy Homestay id=" + id));
    }

    private Room findRoom(Long id) {
        return roomRepository
            .findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phòng id=" + id));
    }
}
