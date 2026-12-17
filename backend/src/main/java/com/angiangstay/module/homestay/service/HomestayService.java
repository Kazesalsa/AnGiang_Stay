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
import com.angiangstay.common.util.SlugUtil;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.repository.UserRepository;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.booking.repository.BookingRepository;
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
import com.angiangstay.module.zone.entity.Zone;
import com.angiangstay.module.zone.repository.ZoneRepository;
import com.angiangstay.module.zone.service.ZoneService;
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
            List<RoomType> matchingTypes = roomTypeRepository.findByHomestay_Id(h.getId()).stream()
                    .filter(rt -> guests == null || rt.getMaxGuests() >= guests)
                    .filter(rt -> minPrice == null || rt.getBasePrice().compareTo(minPrice) >= 0)
                    .filter(rt -> maxPrice == null || rt.getBasePrice().compareTo(maxPrice) <= 0)
                    .toList();
            if (matchingTypes.isEmpty()) {
                continue;
            }

            List<Room> allActiveRooms = roomRepository.findByRoomType_Homestay_IdAndIsActiveTrue(h.getId());
            Set<Long> typeIds = new HashSet<>();
            matchingTypes.forEach(rt -> typeIds.add(rt.getId()));

            Integer availableCount = null;
            if (checkAvailability) {
                int count = (int) allActiveRooms.stream()
                        .filter(r -> typeIds.contains(r.getRoomType().getId()))
                        .filter(r -> isRoomAvailable(r.getId(), checkIn, checkOut))
                        .count();
                if (count == 0) {
                    continue;
                }
                availableCount = count;
            }

            matched.add(buildSummary(h, matchingTypes, allActiveRooms.size(), availableCount));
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
    public List<RoomCalendarDayResponse> getRoomCalendar(Long roomId, LocalDate fromDate, LocalDate toDate) {
        Room room = findRoomOrThrow(roomId);
        LocalDate start = fromDate != null ? fromDate : LocalDate.now();
        LocalDate end = toDate != null ? toDate : start.plusDays(30);
        if (end.isBefore(start) || ChronoUnit.DAYS.between(start, end) > 90) {
            throw new BusinessException("INVALID_DATE_RANGE", "Khoảng ngày xem lịch không hợp lệ (tối đa 90 ngày)");
        }

        List<Booking> activeBookings = bookingRepository.findActiveBookingsInRange(
                room.getId(), BLOCKING_BOOKING_STATUSES, start, end.plusDays(1)
        );
        Map<LocalDate, RoomLock> lockByDate = new HashMap<>();
        for (RoomLock lock : roomLockRepository.findByRoom_IdAndLockDateBetweenOrderByLockDateAsc(roomId, start, end)) {
            lockByDate.put(lock.getLockDate(), lock);
        }

        List<RoomCalendarDayResponse> calendar = new ArrayList<>();
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            RoomLock lock = lockByDate.get(d);
            if (lock != null) {
                calendar.add(RoomCalendarDayResponse.builder()
                        .date(d).status("LOCKED").lockReason(lock.getReason()).build());
                continue;
            }
            final LocalDate day = d;
            Booking matched = activeBookings.stream()
                    .filter(b -> !day.isBefore(b.getCheckIn()) && day.isBefore(b.getCheckOut()))
                    .findFirst().orElse(null);

            if (matched != null) {
                String st = matched.getStatus() == BookingStatus.PENDING_HOLD ? "PENDING_HOLD" : "BOOKED";
                calendar.add(RoomCalendarDayResponse.builder().date(d).status(st).build());
            } else {
                calendar.add(RoomCalendarDayResponse.builder().date(d).status("AVAILABLE").build());
            }
        }
        return calendar;
    }

    public boolean isRoomAvailable(Long roomId, LocalDate checkIn, LocalDate checkOut) {
        return !bookingRepository.hasOverlappingBooking(roomId, BLOCKING_BOOKING_STATUSES, checkIn, checkOut)
                && !roomLockRepository.existsByRoom_IdAndLockDateGreaterThanEqualAndLockDateLessThan(roomId, checkIn, checkOut);
    }

    @Transactional(readOnly = true)
    public List<HomestaySummaryResponse> listHostHomestays(CustomUserDetails currentUser) {
        List<Homestay> homestays = currentUser.getRole() == Role.ADMIN
                ? homestayRepository.findAll(Sort.by(Sort.Direction.DESC, "id"))
                : homestayRepository.findByHost_Id(currentUser.getId());
        return homestays.stream().map(this::toSummary).toList();
    }

    @Transactional(readOnly = true)
    public HomestayDetailResponse getHostHomestayDetail(CustomUserDetails currentUser, Long homestayId) {
        Homestay homestay = findHomestayOrThrow(homestayId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, homestay);
        return buildHomestayDetail(homestay, null, null, false);
    }

    @Transactional
    public HomestaySummaryResponse createHomestay(CustomUserDetails currentUser, HomestayRequest request) {
        User host = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản Host"));
        Zone zone = zoneRepository.findById(request.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + request.getZoneId()));

        String cleanName = request.getName().trim();
        String slug = SlugUtil.resolveUniqueSlug(
                request.getSlug(), cleanName, null, "homestay", homestayRepository::existsBySlug
        );

        Homestay saved = homestayRepository.save(Homestay.builder()
                .zone(zone)
                .host(host)
                .name(cleanName)
                .slug(slug)
                .lat(request.getLat())
                .lng(request.getLng())
                .approvalStatus(currentUser.getRole() == Role.ADMIN ? ApprovalStatus.APPROVED : ApprovalStatus.PENDING)
                .avgRating(BigDecimal.ZERO)
                .reviewCount(0)
                .build());
        return toSummary(saved);
    }

    @Transactional
    public HomestaySummaryResponse updateHomestay(CustomUserDetails currentUser, Long homestayId, HomestayRequest request) {
        Homestay homestay = findHomestayOrThrow(homestayId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, homestay);
        Zone zone = zoneRepository.findById(request.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân khu id=" + request.getZoneId()));

        String cleanName = request.getName().trim();
        homestay.setZone(zone);
        homestay.setName(cleanName);
        homestay.setSlug(SlugUtil.resolveUniqueSlug(
                request.getSlug(), cleanName, homestay.getSlug(), "homestay", homestayRepository::existsBySlug
        ));
        homestay.setLat(request.getLat());
        homestay.setLng(request.getLng());
        return toSummary(homestayRepository.save(homestay));
    }

    @Transactional
    public RoomTypeResponse createRoomType(CustomUserDetails currentUser, Long homestayId, RoomTypeRequest request) {
        Homestay homestay = findHomestayOrThrow(homestayId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, homestay);

        RoomType saved = roomTypeRepository.save(RoomType.builder()
                .homestay(homestay)
                .name(request.getName().trim())
                .basePrice(request.getBasePrice())
                .maxGuests(request.getMaxGuests())
                .amenities(request.getAmenities() != null ? request.getAmenities().trim() : null)
                .build());
        return RoomTypeResponse.from(saved, List.of());
    }

    @Transactional
    public RoomTypeResponse updateRoomType(CustomUserDetails currentUser, Long roomTypeId, RoomTypeRequest request) {
        RoomType roomType = findRoomTypeOrThrow(roomTypeId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, roomType.getHomestay());

        roomType.setName(request.getName().trim());
        roomType.setBasePrice(request.getBasePrice());
        roomType.setMaxGuests(request.getMaxGuests());
        roomType.setAmenities(request.getAmenities() != null ? request.getAmenities().trim() : null);

        RoomType saved = roomTypeRepository.save(roomType);
        List<RoomResponse> rooms = roomRepository.findByRoomType_IdOrderByRoomCodeAsc(saved.getId())
                .stream().map(r -> RoomResponse.from(r, null)).toList();
        return RoomTypeResponse.from(saved, rooms);
    }

    @Transactional
    public void deleteRoomType(CustomUserDetails currentUser, Long roomTypeId) {
        RoomType roomType = findRoomTypeOrThrow(roomTypeId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, roomType.getHomestay());
        roomTypeRepository.delete(roomType);
    }

    @Transactional
    public RoomResponse createRoom(CustomUserDetails currentUser, Long roomTypeId, RoomRequest request) {
        RoomType roomType = findRoomTypeOrThrow(roomTypeId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, roomType.getHomestay());

        String code = request.getRoomCode().trim().toUpperCase(Locale.ROOT);
        if (roomRepository.existsByRoomType_IdAndRoomCodeIgnoreCase(roomTypeId, code)) {
            throw new BusinessException(HttpStatus.CONFLICT, "ROOM_CODE_EXISTS", "Mã phòng " + code + " đã tồn tại");
        }

        Room saved = roomRepository.save(Room.builder()
                .roomType(roomType)
                .roomCode(code)
                .isActive(request.getIsActive() == null || request.getIsActive())
                .build());
        return RoomResponse.from(saved, null);
    }

    @Transactional
    public RoomResponse updateRoom(CustomUserDetails currentUser, Long roomId, RoomRequest request) {
        Room room = findRoomOrThrow(roomId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, room.getRoomType().getHomestay());

        String code = request.getRoomCode().trim().toUpperCase(Locale.ROOT);
        if (!room.getRoomCode().equalsIgnoreCase(code)
                && roomRepository.existsByRoomType_IdAndRoomCodeIgnoreCase(room.getRoomType().getId(), code)) {
            throw new BusinessException(HttpStatus.CONFLICT, "ROOM_CODE_EXISTS", "Mã phòng " + code + " đã tồn tại");
        }

        room.setRoomCode(code);
        if (request.getIsActive() != null) {
            room.setIsActive(request.getIsActive());
        }
        return RoomResponse.from(roomRepository.save(room), null);
    }

    @Transactional
    public void deleteRoom(CustomUserDetails currentUser, Long roomId) {
        Room room = findRoomOrThrow(roomId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, room.getRoomType().getHomestay());
        roomRepository.delete(room);
    }

    @Transactional
    public List<RoomLockResponse> lockRoomDates(CustomUserDetails currentUser, Long roomId, RoomLockRequest request) {
        Room room = findRoomOrThrow(roomId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, room.getRoomType().getHomestay());

        LocalDate start = request.getStartDate();
        LocalDate end = request.getEndDate() != null ? request.getEndDate() : start;
        if (end.isBefore(start) || ChronoUnit.DAYS.between(start, end) > 60) {
            throw new BusinessException("INVALID_DATE_RANGE", "Khoảng ngày khóa lịch không hợp lệ (tối đa 60 ngày)");
        }
        if (bookingRepository.hasOverlappingBooking(roomId, BLOCKING_BOOKING_STATUSES, start, end.plusDays(1))) {
            throw new BookingConflictException("Không thể khóa phòng vì đã có đơn đặt phòng trùng trong khoảng ngày này");
        }

        User locker = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        String reason = request.getReason().trim();

        List<RoomLock> savedLocks = new ArrayList<>();
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            final LocalDate lockDate = d;
            RoomLock lock = roomLockRepository.findByRoom_IdAndLockDate(roomId, lockDate)
                    .orElseGet(() -> RoomLock.builder().room(room).lockDate(lockDate).build());
            lock.setReason(reason);
            lock.setLockedBy(locker);
            savedLocks.add(roomLockRepository.save(lock));
        }
        return savedLocks.stream().map(RoomLockResponse::from).toList();
    }

    @Transactional
    public void unlockRoomDate(CustomUserDetails currentUser, Long roomId, LocalDate lockDate) {
        Room room = findRoomOrThrow(roomId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, room.getRoomType().getHomestay());

        RoomLock lock = roomLockRepository.findByRoom_IdAndLockDate(roomId, lockDate)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lịch khóa ngày " + lockDate));
        roomLockRepository.delete(lock);
    }

    @Transactional(readOnly = true)
    public PageResponse<HomestaySummaryResponse> listAdminHomestays(
            ApprovalStatus status,
            ZoneCode zoneCode,
            String keyword,
            Pageable pageable
    ) {
        List<ApprovalStatus> statuses = status != null
                ? List.of(status)
                : List.of(ApprovalStatus.values());
        List<ZoneCode> zoneCodes = zoneCode != null
                ? List.of(zoneCode)
                : List.of(ZoneCode.values());
        String kwPattern = (keyword != null && !keyword.isBlank())
                ? "%" + keyword.trim().toLowerCase(Locale.ROOT) + "%"
                : "%";
        Page<Homestay> page = homestayRepository.searchAdminHomestays(statuses, zoneCodes, kwPattern, pageable);
        return PageResponse.from(page.map(this::toSummary));
    }

    @Transactional
    public HomestaySummaryResponse updateApprovalStatus(Long homestayId, ApprovalStatus status) {
        Homestay homestay = findHomestayOrThrow(homestayId);
        homestay.setApprovalStatus(status);
        return toSummary(homestayRepository.save(homestay));
    }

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
                            .map(r -> RoomResponse.from(r, checkAvailability ? isRoomAvailable(r.getId(), checkIn, checkOut) : null))
                            .toList();
                    return RoomTypeResponse.from(rt, roomDtos);
                })
                .toList();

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
                .nearbyAttractions(zoneService.getNearbyAttractions(homestay.getLat(), homestay.getLng(), 6))
                .nearbyExperiences(experienceService.listPublicExperiences(homestay.getZone().getCode(), null))
                .build();
    }

    private HomestaySummaryResponse toSummary(Homestay h) {
        List<RoomType> types = roomTypeRepository.findByHomestay_Id(h.getId());
        int activeRooms = roomRepository.findByRoomType_Homestay_IdAndIsActiveTrue(h.getId()).size();
        return buildSummary(h, types, activeRooms, null);
    }

    private HomestaySummaryResponse buildSummary(Homestay h, List<RoomType> types, int activeRoomsCount, Integer availableCount) {
        BigDecimal minPrice = types.stream().map(RoomType::getBasePrice).min(Comparator.naturalOrder()).orElse(null);
        Integer maxGuests = types.stream().map(RoomType::getMaxGuests).max(Comparator.naturalOrder()).orElse(0);
        return HomestaySummaryResponse.from(h, minPrice, maxGuests, activeRoomsCount, availableCount);
    }

    private void validateOptionalDateRange(LocalDate checkIn, LocalDate checkOut) {
        if ((checkIn != null && checkOut == null) || (checkIn == null && checkOut != null)) {
            throw new BusinessException("INVALID_DATE_RANGE", "Vui lòng truyền đủ cả checkIn và checkOut");
        }
        if (checkIn != null && !checkOut.isAfter(checkIn)) {
            throw new BusinessException("INVALID_DATE_RANGE", "Ngày trả phòng phải sau ngày nhận phòng");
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
