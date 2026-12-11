package com.angiangstay.module.homestay.service;

import com.angiangstay.common.enums.ApprovalStatus;
import com.angiangstay.common.enums.BookingStatus;
import com.angiangstay.common.enums.Role;
import com.angiangstay.common.enums.ZoneCode;
import com.angiangstay.common.exception.BookingConflictException;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.common.security.OwnershipChecker;
import com.angiangstay.common.util.InputSanitizer;
import com.angiangstay.common.util.SlugUtil;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.repository.UserRepository;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.booking.repository.BookingRepository;
import com.angiangstay.module.experience.dto.ExperienceResponse;
import com.angiangstay.module.experience.service.ExperienceService;
import com.angiangstay.module.homestay.dto.*;
import com.angiangstay.module.homestay.entity.Homestay;
import com.angiangstay.module.homestay.entity.Room;
import com.angiangstay.module.homestay.entity.RoomLock;
import com.angiangstay.module.homestay.entity.RoomType;
import com.angiangstay.module.homestay.repository.HomestayRepository;
import com.angiangstay.module.homestay.repository.RoomLockRepository;
import com.angiangstay.module.homestay.repository.RoomRepository;
import com.angiangstay.module.homestay.repository.RoomTypeRepository;
import com.angiangstay.module.zone.dto.AttractionResponse;
import com.angiangstay.module.zone.entity.Zone;
import com.angiangstay.module.zone.repository.ZoneRepository;
import com.angiangstay.module.zone.service.ZoneService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
public class HomestayService {

    public static final List<BookingStatus> BLOCKING_BOOKING_STATUSES = List.of(
            BookingStatus.PENDING_HOLD,
            BookingStatus.CONFIRMED,
            BookingStatus.COMPLETED
    );

    private final HomestayRepository homestayRepository;
    private final RoomTypeRepository roomTypeRepository;
    private final RoomRepository roomRepository;
    private final RoomLockRepository roomLockRepository;
    private final BookingRepository bookingRepository;
    private final ZoneRepository zoneRepository;
    private final UserRepository userRepository;
    private final ZoneService zoneService;
    private final ExperienceService experienceService;
    private final OwnershipChecker ownershipChecker;

    // =========================================================================
    // 1. PUBLIC — TÌM KIẾM, CHI TIẾT SEO & LỊCH PHÒNG TRỰC QUAN
    // =========================================================================

    @Transactional(readOnly = true)
    public PageResponse<HomestaySummaryResponse> searchPublicHomestays(
            ZoneCode zoneCode,
            String keyword,
            LocalDate checkIn,
            LocalDate checkOut,
            Integer guests,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            int page,
            int size
    ) {
        validateOptionalDateRange(checkIn, checkOut);
        boolean checkAvailability = checkIn != null && checkOut != null;
        String kw = keyword != null && !keyword.isBlank() ? keyword.trim().toLowerCase(Locale.ROOT) : null;

        List<Homestay> candidates = homestayRepository.findAll(Sort.by(Sort.Direction.DESC, "avgRating", "id"))
                .stream()
                .filter(h -> h.getApprovalStatus() == ApprovalStatus.APPROVED)
                .filter(h -> zoneCode == null || h.getZone().getCode() == zoneCode)
                .filter(h -> kw == null
                        || h.getName().toLowerCase(Locale.ROOT).contains(kw)
                        || h.getSlug().toLowerCase(Locale.ROOT).contains(kw)
                        || h.getZone().getName().toLowerCase(Locale.ROOT).contains(kw))
                .toList();

        List<HomestaySummaryResponse> matched = new ArrayList<>();
        for (Homestay h : candidates) {
            List<RoomType> roomTypes = roomTypeRepository.findByHomestay_Id(h.getId());
            if (roomTypes.isEmpty()) {
                continue;
            }

            List<RoomType> matchingTypes = roomTypes.stream()
                    .filter(rt -> guests == null || rt.getMaxGuests() >= guests)
                    .filter(rt -> minPrice == null || rt.getBasePrice().compareTo(minPrice) >= 0)
                    .filter(rt -> maxPrice == null || rt.getBasePrice().compareTo(maxPrice) <= 0)
                    .toList();

            if (matchingTypes.isEmpty()) {
                continue;
            }

            List<Room> allActiveRooms = roomRepository.findByRoomType_Homestay_IdAndIsActiveTrue(h.getId());
            Set<Long> matchingTypeIds = new HashSet<>();
            matchingTypes.forEach(rt -> matchingTypeIds.add(rt.getId()));

            List<Room> eligibleRooms = allActiveRooms.stream()
                    .filter(r -> matchingTypeIds.contains(r.getRoomType().getId()))
                    .toList();

            Integer availableCount = null;
            if (checkAvailability) {
                int count = 0;
                for (Room r : eligibleRooms) {
                    if (isRoomAvailable(r.getId(), checkIn, checkOut)) {
                        count++;
                    }
                }
                if (count == 0) {
                    continue;
                }
                availableCount = count;
            }

            BigDecimal minBase = matchingTypes.stream()
                    .map(RoomType::getBasePrice)
                    .min(Comparator.naturalOrder())
                    .orElse(null);
            Integer maxCap = matchingTypes.stream()
                    .map(RoomType::getMaxGuests)
                    .max(Comparator.naturalOrder())
                    .orElse(0);

            matched.add(HomestaySummaryResponse.from(h, minBase, maxCap, allActiveRooms.size(), availableCount));
        }

        int safeSize = Math.max(1, Math.min(size, 50));
        int safePage = Math.max(0, page);
        int totalElements = matched.size();
        int totalPages = totalElements == 0 ? 0 : (int) Math.ceil((double) totalElements / safeSize);
        int fromIdx = Math.min(safePage * safeSize, totalElements);
        int toIdx = Math.min(fromIdx + safeSize, totalElements);

        return PageResponse.<HomestaySummaryResponse>builder()
                .content(matched.subList(fromIdx, toIdx))
                .page(safePage)
                .size(safeSize)
                .totalElements(totalElements)
                .totalPages(totalPages)
                .last(safePage + 1 >= totalPages)
                .build();
    }

    @Transactional(readOnly = true)
    public HomestayDetailResponse getPublicHomestayBySlug(String slug, LocalDate checkIn, LocalDate checkOut) {
        Homestay homestay = homestayRepository.findBySlug(slug)
                .filter(h -> h.getApprovalStatus() == ApprovalStatus.APPROVED)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy Homestay slug=" + slug));
        return buildHomestayDetail(homestay, checkIn, checkOut, true);
    }

    @Transactional(readOnly = true)
    public HomestayDetailResponse getPublicHomestayById(Long id, LocalDate checkIn, LocalDate checkOut) {
        Homestay homestay = homestayRepository.findById(id)
                .filter(h -> h.getApprovalStatus() == ApprovalStatus.APPROVED)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy Homestay id=" + id));
        return buildHomestayDetail(homestay, checkIn, checkOut, true);
    }

    @Transactional(readOnly = true)
    public List<RoomCalendarDayResponse> getRoomCalendar(
            Long roomId,
            LocalDate fromDate,
            LocalDate toDate,
            boolean includePrivateDetails
    ) {
        Room room = findRoomOrThrow(roomId);
        if (!includePrivateDetails && room.getRoomType().getHomestay().getApprovalStatus() != ApprovalStatus.APPROVED) {
            throw new ResourceNotFoundException("Không tìm thấy phòng id=" + roomId);
        }

        LocalDate start = fromDate != null ? fromDate : LocalDate.now();
        LocalDate end = toDate != null ? toDate : start.plusDays(30);
        if (end.isBefore(start)) {
            throw new BusinessException("INVALID_DATE_RANGE", "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu");
        }
        if (ChronoUnit.DAYS.between(start, end) > 90) {
            throw new BusinessException("DATE_RANGE_TOO_LARGE", "Chỉ hỗ trợ xem lịch tối đa 90 ngày mỗi lần");
        }

        List<Booking> activeBookings = bookingRepository.findActiveBookingsInRange(
                roomId, BLOCKING_BOOKING_STATUSES, start, end.plusDays(1)
        );
        List<RoomLock> locks = roomLockRepository.findByRoom_IdAndLockDateBetweenOrderByLockDateAsc(roomId, start, end);
        Map<LocalDate, RoomLock> lockByDate = new HashMap<>();
        for (RoomLock lock : locks) {
            lockByDate.put(lock.getLockDate(), lock);
        }

        List<RoomCalendarDayResponse> calendar = new ArrayList<>();
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            RoomLock lock = lockByDate.get(d);
            if (lock != null) {
                calendar.add(RoomCalendarDayResponse.builder()
                        .date(d)
                        .status("LOCKED")
                        .lockReason(includePrivateDetails ? lock.getReason() : null)
                        .build());
                continue;
            }

            final LocalDate currentDay = d;
            Booking matchingBooking = activeBookings.stream()
                    .filter(b -> !currentDay.isBefore(b.getCheckIn()) && currentDay.isBefore(b.getCheckOut()))
                    .findFirst()
                    .orElse(null);

            if (matchingBooking != null) {
                String status = matchingBooking.getStatus() == BookingStatus.PENDING_HOLD ? "PENDING_HOLD" : "BOOKED";
                calendar.add(RoomCalendarDayResponse.builder()
                        .date(d)
                        .status(status)
                        .bookingCode(includePrivateDetails ? matchingBooking.getBookingCode() : null)
                        .build());
            } else {
                calendar.add(RoomCalendarDayResponse.builder()
                        .date(d)
                        .status("AVAILABLE")
                        .build());
            }
        }
        return calendar;
    }

    public boolean isRoomAvailable(Long roomId, LocalDate checkIn, LocalDate checkOut) {
        boolean hasBooking = bookingRepository.hasOverlappingBooking(roomId, BLOCKING_BOOKING_STATUSES, checkIn, checkOut);
        if (hasBooking) {
            return false;
        }
        return !roomLockRepository.existsByRoom_IdAndLockDateGreaterThanEqualAndLockDateLessThan(roomId, checkIn, checkOut);
    }

    // =========================================================================
    // 2. HOST — QUẢN LÝ HOMESTAY, HẠNG PHÒNG, PHÒNG & KHÓA LỊCH THỦ CÔNG
    // =========================================================================

    @Transactional(readOnly = true)
    public List<HomestaySummaryResponse> listHostHomestays(CustomUserDetails currentUser) {
        List<Homestay> homestays = currentUser.getRole() == Role.ADMIN
                ? homestayRepository.findAll(Sort.by(Sort.Direction.DESC, "id"))
                : homestayRepository.findByHost_Id(currentUser.getId());
        return homestays.stream().map(this::toSummary).toList();
    }

    @Transactional(readOnly = true)
    public HomestayDetailResponse getHostHomestayDetail(
            CustomUserDetails currentUser,
            Long homestayId,
            HttpServletRequest httpRequest
    ) {
        Homestay homestay = findHomestayOrThrow(homestayId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, homestay, httpRequest);
        return buildHomestayDetail(homestay, null, null, false);
    }

    @Transactional
    public HomestaySummaryResponse createHomestay(CustomUserDetails currentUser, HomestayRequest request) {
        User host = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản Host"));
        Zone zone = zoneRepository.findById(request.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + request.getZoneId()));

        String cleanName = InputSanitizer.sanitizePlainText(request.getName());
        String slug = resolveUniqueSlug(request.getSlug(), cleanName, null);

        Homestay homestay = Homestay.builder()
                .zone(zone)
                .host(host)
                .name(cleanName)
                .slug(slug)
                .lat(request.getLat())
                .lng(request.getLng())
                .approvalStatus(currentUser.getRole() == Role.ADMIN ? ApprovalStatus.APPROVED : ApprovalStatus.PENDING)
                .avgRating(BigDecimal.ZERO)
                .reviewCount(0)
                .build();

        return toSummary(homestayRepository.save(homestay));
    }

    @Transactional
    public HomestaySummaryResponse updateHomestay(
            CustomUserDetails currentUser,
            Long homestayId,
            HomestayRequest request,
            HttpServletRequest httpRequest
    ) {
        Homestay homestay = findHomestayOrThrow(homestayId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, homestay, httpRequest);

        Zone zone = zoneRepository.findById(request.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + request.getZoneId()));

        String cleanName = InputSanitizer.sanitizePlainText(request.getName());
        String slug = resolveUniqueSlug(request.getSlug(), cleanName, homestay.getSlug());

        homestay.setZone(zone);
        homestay.setName(cleanName);
        homestay.setSlug(slug);
        homestay.setLat(request.getLat());
        homestay.setLng(request.getLng());

        return toSummary(homestayRepository.save(homestay));
    }

    @Transactional
    public RoomTypeResponse createRoomType(
            CustomUserDetails currentUser,
            Long homestayId,
            RoomTypeRequest request,
            HttpServletRequest httpRequest
    ) {
        Homestay homestay = findHomestayOrThrow(homestayId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, homestay, httpRequest);

        RoomType roomType = RoomType.builder()
                .homestay(homestay)
                .name(InputSanitizer.sanitizePlainText(request.getName()))
                .basePrice(request.getBasePrice())
                .maxGuests(request.getMaxGuests())
                .amenities(InputSanitizer.sanitizePlainText(request.getAmenities()))
                .build();

        return RoomTypeResponse.from(roomTypeRepository.save(roomType), List.of());
    }

    @Transactional
    public RoomTypeResponse updateRoomType(
            CustomUserDetails currentUser,
            Long roomTypeId,
            RoomTypeRequest request,
            HttpServletRequest httpRequest
    ) {
        RoomType roomType = findRoomTypeOrThrow(roomTypeId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, roomType.getHomestay(), httpRequest);

        roomType.setName(InputSanitizer.sanitizePlainText(request.getName()));
        roomType.setBasePrice(request.getBasePrice());
        roomType.setMaxGuests(request.getMaxGuests());
        roomType.setAmenities(InputSanitizer.sanitizePlainText(request.getAmenities()));

        RoomType saved = roomTypeRepository.save(roomType);
        List<RoomResponse> rooms = roomRepository.findByRoomType_IdOrderByRoomCodeAsc(saved.getId())
                .stream().map(r -> RoomResponse.from(r, null)).toList();
        return RoomTypeResponse.from(saved, rooms);
    }

    @Transactional
    public void deleteRoomType(CustomUserDetails currentUser, Long roomTypeId, HttpServletRequest httpRequest) {
        RoomType roomType = findRoomTypeOrThrow(roomTypeId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, roomType.getHomestay(), httpRequest);
        roomTypeRepository.delete(roomType);
    }

    @Transactional
    public RoomResponse createRoom(
            CustomUserDetails currentUser,
            Long roomTypeId,
            RoomRequest request,
            HttpServletRequest httpRequest
    ) {
        RoomType roomType = findRoomTypeOrThrow(roomTypeId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, roomType.getHomestay(), httpRequest);

        String code = InputSanitizer.sanitizePlainText(request.getRoomCode()).toUpperCase(Locale.ROOT);
        if (roomRepository.existsByRoomType_IdAndRoomCodeIgnoreCase(roomTypeId, code)) {
            throw new BusinessException(HttpStatus.CONFLICT, "ROOM_CODE_EXISTS",
                    "Mã phòng " + code + " đã tồn tại trong hạng phòng này");
        }

        Room room = Room.builder()
                .roomType(roomType)
                .roomCode(code)
                .isActive(request.getIsActive() == null || request.getIsActive())
                .build();
        return RoomResponse.from(roomRepository.save(room), null);
    }

    @Transactional
    public RoomResponse updateRoom(
            CustomUserDetails currentUser,
            Long roomId,
            RoomRequest request,
            HttpServletRequest httpRequest
    ) {
        Room room = findRoomOrThrow(roomId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, room.getRoomType().getHomestay(), httpRequest);

        String code = InputSanitizer.sanitizePlainText(request.getRoomCode()).toUpperCase(Locale.ROOT);
        if (!room.getRoomCode().equalsIgnoreCase(code)
                && roomRepository.existsByRoomType_IdAndRoomCodeIgnoreCase(room.getRoomType().getId(), code)) {
            throw new BusinessException(HttpStatus.CONFLICT, "ROOM_CODE_EXISTS",
                    "Mã phòng " + code + " đã tồn tại trong hạng phòng này");
        }

        room.setRoomCode(code);
        if (request.getIsActive() != null) {
            room.setIsActive(request.getIsActive());
        }
        return RoomResponse.from(roomRepository.save(room), null);
    }

    @Transactional
    public void deleteRoom(CustomUserDetails currentUser, Long roomId, HttpServletRequest httpRequest) {
        Room room = findRoomOrThrow(roomId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, room.getRoomType().getHomestay(), httpRequest);
        roomRepository.delete(room);
    }

    @Transactional
    public List<RoomLockResponse> lockRoomDates(
            CustomUserDetails currentUser,
            Long roomId,
            RoomLockRequest request,
            HttpServletRequest httpRequest
    ) {
        Room room = findRoomOrThrow(roomId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, room.getRoomType().getHomestay(), httpRequest);

        LocalDate start = request.getStartDate();
        LocalDate end = request.getEndDate() != null ? request.getEndDate() : start;
        if (end.isBefore(start)) {
            throw new BusinessException("INVALID_DATE_RANGE", "Ngày kết thúc khóa phải lớn hơn hoặc bằng ngày bắt đầu");
        }
        if (ChronoUnit.DAYS.between(start, end) > 60) {
            throw new BusinessException("LOCK_RANGE_TOO_LARGE", "Chỉ hỗ trợ khóa thủ công tối đa 60 ngày mỗi lần");
        }

        // Kiểm tra trước tầng ứng dụng (và Trigger V3 trg_room_locks_check_booking bảo vệ lớp DB)
        if (bookingRepository.hasOverlappingBooking(roomId, BLOCKING_BOOKING_STATUSES, start, end.plusDays(1))) {
            throw new BookingConflictException("Không thể khóa phòng vì đã có đơn đặt phòng trùng trong khoảng ngày này");
        }

        User locker = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        String cleanReason = InputSanitizer.sanitizePlainText(request.getReason());

        List<RoomLock> savedLocks = new ArrayList<>();
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            Optional<RoomLock> existing = roomLockRepository.findByRoom_IdAndLockDate(roomId, d);
            if (existing.isPresent()) {
                RoomLock lock = existing.get();
                lock.setReason(cleanReason);
                lock.setLockedBy(locker);
                savedLocks.add(roomLockRepository.save(lock));
            } else {
                savedLocks.add(roomLockRepository.save(RoomLock.builder()
                        .room(room)
                        .lockedBy(locker)
                        .lockDate(d)
                        .reason(cleanReason)
                        .build()));
            }
        }
        return savedLocks.stream().map(RoomLockResponse::from).toList();
    }

    @Transactional
    public void unlockRoomDate(
            CustomUserDetails currentUser,
            Long roomId,
            LocalDate lockDate,
            HttpServletRequest httpRequest
    ) {
        Room room = findRoomOrThrow(roomId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, room.getRoomType().getHomestay(), httpRequest);

        RoomLock lock = roomLockRepository.findByRoom_IdAndLockDate(roomId, lockDate)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lịch khóa ngày " + lockDate));
        roomLockRepository.delete(lock);
    }

    @Transactional(readOnly = true)
    public List<RoomLockResponse> listHomestayLocks(
            CustomUserDetails currentUser,
            Long homestayId,
            LocalDate fromDate,
            LocalDate toDate,
            HttpServletRequest httpRequest
    ) {
        Homestay homestay = findHomestayOrThrow(homestayId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, homestay, httpRequest);

        LocalDate start = fromDate != null ? fromDate : LocalDate.now();
        LocalDate end = toDate != null ? toDate : start.plusDays(60);
        return roomLockRepository.findByRoom_RoomType_Homestay_IdAndLockDateBetweenOrderByLockDateAsc(homestayId, start, end)
                .stream()
                .map(RoomLockResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<RoomCalendarDayResponse> getHostRoomCalendar(
            CustomUserDetails currentUser,
            Long roomId,
            LocalDate fromDate,
            LocalDate toDate,
            HttpServletRequest httpRequest
    ) {
        Room room = findRoomOrThrow(roomId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, room.getRoomType().getHomestay(), httpRequest);
        return getRoomCalendar(roomId, fromDate, toDate, true);
    }

    // =========================================================================
    // 3. ADMIN — DANH SÁCH & DUYỆT HOMESTAY
    // =========================================================================

    @Transactional(readOnly = true)
    public PageResponse<HomestaySummaryResponse> listAdminHomestays(
            ApprovalStatus status,
            ZoneCode zoneCode,
            Pageable pageable
    ) {
        Page<Homestay> page;
        if (status != null && zoneCode != null) {
            page = homestayRepository.findByZone_CodeAndApprovalStatus(zoneCode, status, pageable);
        } else if (status != null) {
            page = homestayRepository.findByApprovalStatus(status, pageable);
        } else {
            page = homestayRepository.findAll(pageable);
        }
        return PageResponse.from(page.map(this::toSummary));
    }

    @Transactional
    public HomestaySummaryResponse updateApprovalStatus(Long homestayId, ApprovalStatus status) {
        Homestay homestay = findHomestayOrThrow(homestayId);
        homestay.setApprovalStatus(status);
        return toSummary(homestayRepository.save(homestay));
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private HomestayDetailResponse buildHomestayDetail(
            Homestay homestay,
            LocalDate checkIn,
            LocalDate checkOut,
            boolean activeRoomsOnly
    ) {
        validateOptionalDateRange(checkIn, checkOut);
        boolean checkAvailability = checkIn != null && checkOut != null;

        List<RoomTypeResponse> roomTypeResponses = roomTypeRepository.findByHomestay_Id(homestay.getId())
                .stream()
                .map(rt -> {
                    List<Room> rooms = activeRoomsOnly
                            ? roomRepository.findByRoomType_IdAndIsActiveTrue(rt.getId())
                            : roomRepository.findByRoomType_IdOrderByRoomCodeAsc(rt.getId());
                    List<RoomResponse> roomDtos = rooms.stream()
                            .map(r -> RoomResponse.from(
                                    r,
                                    checkAvailability ? isRoomAvailable(r.getId(), checkIn, checkOut) : null
                            ))
                            .toList();
                    return RoomTypeResponse.from(rt, roomDtos);
                })
                .toList();

        List<AttractionResponse> nearbyAttractions = zoneService.getNearbyAttractions(homestay.getLat(), homestay.getLng(), 6);
        List<ExperienceResponse> nearbyExperiences = experienceService.listPublicExperiences(homestay.getZone().getCode(), null);

        return HomestayDetailResponse.builder()
                .id(homestay.getId())
                .name(homestay.getName())
                .slug(homestay.getSlug())
                .zoneId(homestay.getZone().getId())
                .zoneCode(homestay.getZone().getCode())
                .zoneName(homestay.getZone().getName())
                .hostId(homestay.getHost().getId())
                .hostName(homestay.getHost().getFullName())
                .lat(homestay.getLat())
                .lng(homestay.getLng())
                .approvalStatus(homestay.getApprovalStatus())
                .avgRating(homestay.getAvgRating())
                .reviewCount(homestay.getReviewCount())
                .roomTypes(roomTypeResponses)
                .nearbyAttractions(nearbyAttractions)
                .nearbyExperiences(nearbyExperiences)
                .build();
    }

    private HomestaySummaryResponse toSummary(Homestay h) {
        List<RoomType> types = roomTypeRepository.findByHomestay_Id(h.getId());
        BigDecimal minPrice = types.stream().map(RoomType::getBasePrice).min(Comparator.naturalOrder()).orElse(null);
        Integer maxGuests = types.stream().map(RoomType::getMaxGuests).max(Comparator.naturalOrder()).orElse(0);
        int activeRooms = roomRepository.findByRoomType_Homestay_IdAndIsActiveTrue(h.getId()).size();
        return HomestaySummaryResponse.from(h, minPrice, maxGuests, activeRooms, null);
    }

    private String resolveUniqueSlug(String requestedSlug, String name, String currentSlug) {
        String baseSlug = SlugUtil.toSlug(requestedSlug != null && !requestedSlug.isBlank() ? requestedSlug : name);
        if (baseSlug.isBlank()) {
            baseSlug = "homestay";
        }
        if (baseSlug.equals(currentSlug)) {
            return baseSlug;
        }
        String candidate = baseSlug;
        int suffix = 2;
        while (homestayRepository.existsBySlug(candidate)) {
            candidate = baseSlug + "-" + suffix++;
        }
        return candidate;
    }

    private void validateOptionalDateRange(LocalDate checkIn, LocalDate checkOut) {
        if ((checkIn != null && checkOut == null) || (checkIn == null && checkOut != null)) {
            throw new BusinessException("INVALID_DATE_RANGE", "Vui lòng truyền đủ cả checkIn và checkOut");
        }
        if (checkIn != null && !checkOut.isAfter(checkIn)) {
            throw new BusinessException("INVALID_DATE_RANGE", "Ngày trả phòng (checkOut) phải sau ngày nhận phòng (checkIn)");
        }
    }

    private Homestay findHomestayOrThrow(Long id) {
        return homestayRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy Homestay id=" + id));
    }

    private RoomType findRoomTypeOrThrow(Long id) {
        return roomTypeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hạng phòng id=" + id));
    }

    private Room findRoomOrThrow(Long id) {
        return roomRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phòng id=" + id));
    }
}
