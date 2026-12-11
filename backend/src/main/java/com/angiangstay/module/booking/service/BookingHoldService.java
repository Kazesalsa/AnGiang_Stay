package com.angiangstay.module.booking.service;

import com.angiangstay.common.enums.*;
import com.angiangstay.common.exception.BookingConflictException;
import com.angiangstay.common.exception.BusinessException;
import com.angiangstay.common.exception.ResourceNotFoundException;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.CustomUserDetails;
import com.angiangstay.common.security.OwnershipChecker;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.repository.UserRepository;
import com.angiangstay.module.booking.dto.BookingResponse;
import com.angiangstay.module.booking.dto.CreateBookingRequest;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.booking.entity.BookingExperience;
import com.angiangstay.module.booking.entity.BookingNight;
import com.angiangstay.module.booking.repository.BookingExperienceRepository;
import com.angiangstay.module.booking.repository.BookingNightRepository;
import com.angiangstay.module.booking.repository.BookingRepository;
import com.angiangstay.module.booking.websocket.CalendarRealtimePublisher;
import com.angiangstay.module.experience.entity.Experience;
import com.angiangstay.module.experience.repository.ExperienceRepository;
import com.angiangstay.module.homestay.entity.Homestay;
import com.angiangstay.module.homestay.entity.Room;
import com.angiangstay.module.homestay.repository.RoomLockRepository;
import com.angiangstay.module.homestay.repository.RoomRepository;
import com.angiangstay.module.homestay.service.HomestayService;
import com.angiangstay.module.marketing.entity.Affiliate;
import com.angiangstay.module.marketing.entity.Voucher;
import com.angiangstay.module.marketing.repository.AffiliateRepository;
import com.angiangstay.module.marketing.repository.VoucherRepository;
import com.angiangstay.module.notification.service.SmtpEmailService;
import com.angiangstay.module.payment.entity.Payment;
import com.angiangstay.module.payment.repository.PaymentRepository;
import com.angiangstay.module.payout.service.EscrowSettlementService;
import com.angiangstay.module.pricing.dto.NightPriceBreakdown;
import com.angiangstay.module.pricing.dto.PricePreviewRequest;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import com.angiangstay.module.securitylog.service.SecurityLogService;
import com.angiangstay.module.tracking.entity.TrackingEvent;
import com.angiangstay.module.tracking.repository.TrackingEventRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Dịch vụ nghiệp vụ Đặt phòng cốt lõi (UC06–UC10, UC13, UC19, UC20, UC22):
 * - Giữ chỗ PENDING_HOLD 15 phút + chống trùng lịch tầng DB (btree_gist) + Price Snapshot booking_nights
 * - WebSocket đồng bộ lịch phòng thời gian thực
 * - Hủy phòng tính hoàn tiền tự động 80% / 50% / 0% theo mốc 14:00 (UTC+7)
 * - Host vận hành Check-in, Check-out (COMPLETED -> Escrow 85/15) và No-show (sau 22:00 UTC+7)
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BookingHoldService {

    private static final DateTimeFormatter BOOKING_CODE_DATE = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final DateTimeFormatter VN_DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final BigDecimal REFUND_80 = new BigDecimal("0.80");
    private static final BigDecimal REFUND_50 = new BigDecimal("0.50");
    private static final BigDecimal REFUND_00 = new BigDecimal("0.00");

    private final BookingRepository bookingRepository;
    private final BookingNightRepository bookingNightRepository;
    private final BookingExperienceRepository bookingExperienceRepository;
    private final RoomRepository roomRepository;
    private final RoomLockRepository roomLockRepository;
    private final UserRepository userRepository;
    private final ExperienceRepository experienceRepository;
    private final VoucherRepository voucherRepository;
    private final AffiliateRepository affiliateRepository;
    private final PaymentRepository paymentRepository;
    private final TrackingEventRepository trackingEventRepository;
    private final DynamicPricingService dynamicPricingService;
    private final EscrowSettlementService escrowSettlementService;
    private final CalendarRealtimePublisher calendarPublisher;
    private final OwnershipChecker ownershipChecker;
    private final SecurityLogService securityLogService;
    private final SmtpEmailService smtpEmailService;

    @Value("${app.booking.hold-duration-minutes:15}")
    private int holdDurationMinutes;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

    // =========================================================================
    // 1. TẠO ĐƠN GIỮ CHỖ 15 PHÚT (PENDING_HOLD) + PRICE SNAPSHOT
    // =========================================================================

    @Transactional
    public BookingResponse createBookingHold(CustomUserDetails currentUser, CreateBookingRequest request) {
        if (!request.getCheckOut().isAfter(request.getCheckIn())) {
            throw new BusinessException("INVALID_DATE_RANGE", "Ngày trả phòng phải sau ngày nhận phòng");
        }

        User customer = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản khách hàng"));
        Room room = roomRepository.findById(request.getRoomId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phòng id=" + request.getRoomId()));
        Homestay homestay = room.getRoomType().getHomestay();

        if (!Boolean.TRUE.equals(room.getIsActive()) || homestay.getApprovalStatus() != ApprovalStatus.APPROVED) {
            throw new BusinessException("ROOM_UNAVAILABLE", "Phòng hiện không mở đặt trực tuyến");
        }
        if (request.getGuests() > room.getRoomType().getMaxGuests()) {
            throw new BusinessException("EXCEEDS_MAX_GUESTS",
                    "Số khách vượt quá sức chứa tối đa của hạng phòng (" + room.getRoomType().getMaxGuests() + " khách)");
        }

        // Kiểm tra nhanh tầng ứng dụng trước khi insert (PostgreSQL EXCLUDE gist + Trigger V3 vẫn bảo chứng lớp cuối)
        if (bookingRepository.hasOverlappingBooking(
                room.getId(), HomestayService.BLOCKING_BOOKING_STATUSES, request.getCheckIn(), request.getCheckOut())) {
            throw new BookingConflictException("Phòng đã có người giữ chỗ hoặc đặt trong khoảng ngày này");
        }
        if (roomLockRepository.existsByRoom_IdAndLockDateGreaterThanEqualAndLockDateLessThan(
                room.getId(), request.getCheckIn(), request.getCheckOut())) {
            throw new BookingConflictException("Phòng đã bị Chủ Homestay khóa lịch trong khoảng ngày này");
        }

        // Tính giá từng đêm hoàn toàn tại Backend (tuyệt đối không tin giá từ Frontend)
        List<NightPriceBreakdown> nightBreakdowns = dynamicPricingService.calculateStayNights(
                request.getCheckIn(),
                request.getCheckOut(),
                room.getRoomType().getBasePrice(),
                homestay.getZone().getId()
        );
        BigDecimal roomRevenue = nightBreakdowns.stream()
                .map(NightPriceBreakdown::getNightPrice)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // Tính trải nghiệm đặt kèm
        List<BookingExperience> pendingExperiences = new ArrayList<>();
        BigDecimal experienceRevenue = BigDecimal.ZERO;
        if (request.getExperiences() != null) {
            for (PricePreviewRequest.ExperienceItemRequest item : request.getExperiences()) {
                Experience exp = experienceRepository.findById(item.getExperienceId())
                        .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                        .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy trải nghiệm id=" + item.getExperienceId()));
                DynamicPricingService.ExperienceCalcResult calc =
                        dynamicPricingService.calculateExperienceItem(exp.getPrice(), item.getQuantity(), exp.getMarginRate());
                experienceRevenue = experienceRevenue.add(calc.subtotal());
                pendingExperiences.add(BookingExperience.builder()
                        .experience(exp)
                        .quantity(item.getQuantity())
                        .unitPrice(DynamicPricingService.roundVnd(exp.getPrice()))
                        .subtotal(calc.subtotal())
                        .marginRateSnapshot(exp.getMarginRate())
                        .platformMargin(calc.platformMargin())
                        .build());
            }
        }

        // Kiểm tra & khóa lượt dùng Voucher ngay khi tạo PENDING_HOLD
        LocalDateTime nowVn = LocalDateTime.now(DynamicPricingService.VN_ZONE);
        Voucher voucher = null;
        BigDecimal voucherDiscount = BigDecimal.ZERO;
        if (request.getVoucherCode() != null && !request.getVoucherCode().isBlank()) {
            voucher = voucherRepository.findByCodeIgnoreCase(request.getVoucherCode().trim())
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy mã Voucher: " + request.getVoucherCode()));
            voucherDiscount = dynamicPricingService.calculateVoucherDiscount(voucher, roomRevenue, experienceRevenue, nowVn);
            voucher.setUsedCount(voucher.getUsedCount() + 1);
            voucherRepository.save(voucher);
        }

        Affiliate affiliate = null;
        if (request.getAffiliateCode() != null && !request.getAffiliateCode().isBlank()) {
            affiliate = affiliateRepository.findByCodeIgnoreCase(request.getAffiliateCode().trim()).orElse(null);
        }

        BigDecimal totalAmount = roomRevenue.add(experienceRevenue).subtract(voucherDiscount);
        LocalDateTime holdExpiresAt = nowVn.plusMinutes(holdDurationMinutes);

        Booking booking = Booking.builder()
                .bookingCode(generateUniqueBookingCode(request.getCheckIn()))
                .user(customer)
                .homestay(homestay)
                .room(room)
                .voucher(voucher)
                .affiliate(affiliate)
                .checkIn(request.getCheckIn())
                .checkOut(request.getCheckOut())
                .nights(nightBreakdowns.size())
                .guests(request.getGuests())
                .createdAt(nowVn)
                .roomRevenue(roomRevenue)
                .experienceRevenue(experienceRevenue)
                .voucherDiscount(voucherDiscount)
                .totalAmount(totalAmount)
                .status(BookingStatus.PENDING_HOLD)
                .holdExpiresAt(holdExpiresAt)
                .isDemo(false)
                .build();

        booking = bookingRepository.saveAndFlush(booking);

        // Lưu Price Snapshot từng đêm (booking_nights)
        List<BookingNight> nightEntities = new ArrayList<>();
        for (NightPriceBreakdown nb : nightBreakdowns) {
            nightEntities.add(BookingNight.builder()
                    .booking(booking)
                    .room(room)
                    .stayDate(nb.getStayDate())
                    .basePrice(nb.getBasePrice())
                    .factor(nb.getFactor())
                    .nightPrice(nb.getNightPrice())
                    .build());
        }
        bookingNightRepository.saveAll(nightEntities);

        // Lưu trải nghiệm kèm (booking_experiences)
        for (BookingExperience be : pendingExperiences) {
            be.setBooking(booking);
        }
        if (!pendingExperiences.isEmpty()) {
            bookingExperienceRepository.saveAll(pendingExperiences);
        }

        // Ghi sự kiện phễu start_checkout vào tracking_events
        String sessionId = request.getSessionId() != null && !request.getSessionId().isBlank()
                ? request.getSessionId().trim()
                : "sess-" + booking.getBookingCode();
        trackingEventRepository.save(TrackingEvent.builder()
                .sessionId(sessionId)
                .user(customer)
                .booking(booking)
                .eventName("start_checkout")
                .utmSource(request.getUtmSource())
                .utmCampaign(request.getUtmCampaign())
                .deviceType(request.getDeviceType() != null ? request.getDeviceType() : DeviceType.DESKTOP)
                .eventTime(nowVn)
                .isDemo(false)
                .build());

        // Đồng bộ lịch phòng real-time qua WebSocket
        calendarPublisher.publishCalendarUpdate(
                homestay.getId(), room.getId(), booking.getCheckIn(), booking.getCheckOut(), "ROOM_HELD", holdExpiresAt
        );

        return toResponse(booking, nightEntities, pendingExperiences);
    }

    // =========================================================================
    // 2. TỰ ĐỘNG NHẢ GIỮ CHỖ HẾT HẠN (CRONJOB 1 PHÚT -> EXPIRED)
    // =========================================================================

    @Transactional
    public boolean expireSingleHold(Long bookingId) {
        Booking booking = bookingRepository.findById(bookingId).orElse(null);
        if (booking == null || booking.getStatus() != BookingStatus.PENDING_HOLD) {
            return false;
        }
        booking.setStatus(BookingStatus.EXPIRED);
        bookingRepository.save(booking);

        // Nhả lại lượt dùng Voucher (chỉ nhả khi PENDING_HOLD -> EXPIRED)
        if (booking.getVoucher() != null) {
            Voucher v = booking.getVoucher();
            v.setUsedCount(Math.max(0, v.getUsedCount() - 1));
            voucherRepository.save(v);
        }

        // Đánh dấu các giao dịch thanh toán PENDING là FAILED
        List<Payment> payments = paymentRepository.findByBooking_Id(booking.getId());
        for (Payment p : payments) {
            if (p.getStatus() == PaymentStatus.PENDING) {
                p.setStatus(PaymentStatus.FAILED);
                paymentRepository.save(p);
            }
        }

        calendarPublisher.publishCalendarUpdate(
                booking.getHomestay().getId(),
                booking.getRoom().getId(),
                booking.getCheckIn(),
                booking.getCheckOut(),
                "ROOM_RELEASED",
                null
        );
        log.info("Đã tự động nhả giữ chỗ hết hạn bookingCode={}", booking.getBookingCode());
        return true;
    }

    // =========================================================================
    // 3. KHÁCH HÀNG XEM ĐƠN & HỦY PHÒNG (HOÀN TIỀN 80% / 50% / 0%)
    // =========================================================================

    @Transactional(readOnly = true)
    public PageResponse<BookingResponse> listMyBookings(CustomUserDetails currentUser, Pageable pageable) {
        return PageResponse.from(
                bookingRepository.findByUser_IdOrderByCreatedAtDesc(currentUser.getId(), pageable)
                        .map(this::toFullResponse)
        );
    }

    @Transactional(readOnly = true)
    public BookingResponse getBookingDetail(CustomUserDetails currentUser, Long bookingId, HttpServletRequest httpRequest) {
        Booking booking = findBookingOrThrow(bookingId);
        ownershipChecker.assertCanAccessBooking(currentUser, booking, httpRequest);
        return toFullResponse(booking);
    }

    /**
     * Tính tỷ lệ hoàn tiền phòng theo mốc 14:00 (UTC+7) ngày check_in (khớp 100% TC11-TC15).
     */
    public static BigDecimal computeRoomRefundRate(LocalDate checkIn, ZonedDateTime cancelAt) {
        ZonedDateTime cancelVn = cancelAt.withZoneSameInstant(DynamicPricingService.VN_ZONE);
        ZonedDateTime deadlineVn = checkIn.atTime(14, 0, 0).atZone(DynamicPricingService.VN_ZONE);
        long secondsBefore = Duration.between(cancelVn, deadlineVn).getSeconds();
        if (secondsBefore >= 72L * 3600L) {
            return REFUND_80;
        }
        if (secondsBefore >= 24L * 3600L) {
            return REFUND_50;
        }
        return REFUND_00;
    }

    /**
     * Kiểm tra điều kiện hợp lệ để Host ghi nhận No-show (mốc 22:00 UTC+7 ngày check_in — khớp NS01-NS04).
     */
    public static boolean isNoShowAllowed(BookingStatus status, LocalDateTime checkedInAt, LocalDate checkIn, ZonedDateTime now) {
        if (status != BookingStatus.CONFIRMED || checkedInAt != null) {
            return false;
        }
        ZonedDateTime nowVn = now.withZoneSameInstant(DynamicPricingService.VN_ZONE);
        ZonedDateTime noShowThreshold = checkIn.atTime(22, 0, 0).atZone(DynamicPricingService.VN_ZONE);
        return !nowVn.isBefore(noShowThreshold);
    }

    @Transactional
    public BookingResponse cancelBooking(
            CustomUserDetails currentUser,
            Long bookingId,
            BigDecimal experienceRefundRateOverride,
            HttpServletRequest httpRequest
    ) {
        Booking booking = findBookingOrThrow(bookingId);
        ownershipChecker.assertCustomerOwnsBooking(currentUser, booking, httpRequest);

        // Nếu chưa thanh toán (PENDING_HOLD) -> nhả lịch & nhả lượt Voucher ngay, không hoàn tiền
        if (booking.getStatus() == BookingStatus.PENDING_HOLD) {
            expireSingleHold(booking.getId());
            return toFullResponse(findBookingOrThrow(bookingId));
        }

        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new BusinessException("BOOKING_CANNOT_CANCEL",
                    "Chỉ có thể hủy đơn ở trạng thái PENDING_HOLD hoặc CONFIRMED");
        }
        if (booking.getCheckedInAt() != null) {
            throw new BusinessException("BOOKING_ALREADY_CHECKED_IN",
                    "Không thể hủy đơn sau khi đã làm thủ tục Check-in");
        }

        ZonedDateTime nowZoned = ZonedDateTime.now(DynamicPricingService.VN_ZONE);
        LocalDateTime nowVn = nowZoned.toLocalDateTime();
        BigDecimal roomRefundRate = computeRoomRefundRate(booking.getCheckIn(), nowZoned);
        BigDecimal expRefundRate = experienceRefundRateOverride != null
                ? experienceRefundRateOverride
                : EscrowSettlementService.DEFAULT_EXPERIENCE_REFUND_RATE;

        EscrowSettlementService.CancellationSettlementResult settlement =
                escrowSettlementService.settleCancelledBooking(booking, roomRefundRate, expRefundRate);

        booking.setStatus(BookingStatus.CANCELLED);
        booking.setCancelledAt(nowVn);
        booking.setRefundRate(roomRefundRate);
        booking.setRefundAmount(settlement.totalRefundAmount());
        bookingRepository.save(booking);

        // Cập nhật trạng thái thanh toán sang REFUNDED nếu có tiền hoàn lại cho khách
        if (settlement.totalRefundAmount().compareTo(BigDecimal.ZERO) > 0) {
            paymentRepository.findFirstByBooking_IdAndStatusOrderByIdDesc(booking.getId(), PaymentStatus.PAID)
                    .ifPresent(p -> {
                        p.setStatus(PaymentStatus.REFUNDED);
                        paymentRepository.save(p);
                    });
        }

        // Giám sát hành vi hủy đơn bất thường (>= 3 đơn hủy trong 24 giờ)
        long recentCancels = bookingRepository.countByUser_IdAndStatusAndCancelledAtAfter(
                booking.getUser().getId(), BookingStatus.CANCELLED, nowVn.minusHours(24)
        );
        if (recentCancels >= 3) {
            securityLogService.log(
                    SecurityEventType.ABNORMAL_CANCELLATION,
                    booking.getUser(),
                    currentUser.getRole().name(),
                    httpRequest,
                    "Khách hàng hủy bất thường " + recentCancels + " đơn trong 24 giờ (mới nhất: " + booking.getBookingCode() + ")"
            );
        }

        calendarPublisher.publishCalendarUpdate(
                booking.getHomestay().getId(),
                booking.getRoom().getId(),
                booking.getCheckIn(),
                booking.getCheckOut(),
                "ROOM_RELEASED",
                null
        );

        return toFullResponse(booking);
    }

    // =========================================================================
    // 4. HOST VẬN HÀNH: XEM ĐƠN, CHECK-IN, CHECK-OUT (COMPLETED) & NO-SHOW
    // =========================================================================

    @Transactional(readOnly = true)
    public PageResponse<BookingResponse> listHostBookings(CustomUserDetails currentUser, Pageable pageable) {
        if (currentUser.getRole() == Role.ADMIN) {
            return PageResponse.from(bookingRepository.findAll(pageable).map(this::toFullResponse));
        }
        return PageResponse.from(
                bookingRepository.findByHomestay_Host_IdOrderByCreatedAtDesc(currentUser.getId(), pageable)
                        .map(this::toFullResponse)
        );
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> listHostTodayBookings(CustomUserDetails currentUser) {
        LocalDate todayVn = LocalDate.now(DynamicPricingService.VN_ZONE);
        return bookingRepository.findHostTodayArrivalsAndDepartures(currentUser.getId(), todayVn)
                .stream()
                .map(this::toFullResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public BookingResponse lookupByBookingCode(
            CustomUserDetails currentUser,
            String bookingCode,
            HttpServletRequest httpRequest
    ) {
        Booking booking = bookingRepository.findByBookingCode(bookingCode.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt phòng mã " + bookingCode));
        ownershipChecker.assertHostOwnsHomestay(currentUser, booking.getHomestay(), httpRequest);
        return toFullResponse(booking);
    }

    @Transactional
    public BookingResponse checkIn(CustomUserDetails currentUser, Long bookingId, HttpServletRequest httpRequest) {
        Booking booking = findBookingOrThrow(bookingId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, booking.getHomestay(), httpRequest);

        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new BusinessException("INVALID_STATUS_FOR_CHECKIN",
                    "Chỉ được Check-in cho đơn ở trạng thái CONFIRMED (hiện tại: " + booking.getStatus() + ")");
        }
        if (booking.getCheckedInAt() != null) {
            throw new BusinessException("ALREADY_CHECKED_IN", "Đơn hàng này đã được xác nhận Check-in trước đó");
        }

        User host = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản Host"));
        booking.setCheckedInAt(LocalDateTime.now(DynamicPricingService.VN_ZONE));
        booking.setCheckedInBy(host);
        bookingRepository.save(booking);
        return toFullResponse(booking);
    }

    @Transactional
    public BookingResponse checkOut(CustomUserDetails currentUser, Long bookingId, HttpServletRequest httpRequest) {
        Booking booking = findBookingOrThrow(bookingId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, booking.getHomestay(), httpRequest);

        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new BusinessException("INVALID_STATUS_FOR_CHECKOUT",
                    "Chỉ được Check-out cho đơn ở trạng thái CONFIRMED (hiện tại: " + booking.getStatus() + ")");
        }
        if (booking.getCheckedInAt() == null) {
            throw new BusinessException("NOT_CHECKED_IN_YET", "Cần xác nhận Check-in trước khi thực hiện Check-out");
        }

        booking.setCheckedOutAt(LocalDateTime.now(DynamicPricingService.VN_ZONE));
        booking.setStatus(BookingStatus.COMPLETED);
        bookingRepository.save(booking);

        // Tự động kích hoạt đối soát Escrow 85/15 (COMPLETED_STAY)
        escrowSettlementService.settleCompletedStay(booking);

        // Gửi Email mời đánh giá dịch vụ qua SMTP
        Map<String, Object> emailVars = Map.of(
                "customerName", booking.getUser().getFullName(),
                "homestayName", booking.getHomestay().getName(),
                "bookingCode", booking.getBookingCode(),
                "reviewUrl", frontendUrl + "/bookings/" + booking.getId() + "/review"
        );
        smtpEmailService.sendTemplateEmail(
                booking,
                booking.getUser().getEmail(),
                "[AnGiangStay] Cảm ơn bạn đã lưu trú — Mời đánh giá đơn " + booking.getBookingCode(),
                EmailType.REVIEW_REQUEST,
                emailVars
        );

        return toFullResponse(booking);
    }

    @Transactional
    public BookingResponse markNoShow(CustomUserDetails currentUser, Long bookingId, HttpServletRequest httpRequest) {
        Booking booking = findBookingOrThrow(bookingId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, booking.getHomestay(), httpRequest);

        ZonedDateTime nowZoned = ZonedDateTime.now(DynamicPricingService.VN_ZONE);
        if (!isNoShowAllowed(booking.getStatus(), booking.getCheckedInAt(), booking.getCheckIn(), nowZoned)) {
            throw new BusinessException("NOSHOW_NOT_ALLOWED",
                    "Chỉ được ghi nhận No-show sau 22:00 ngày check-in (" + booking.getCheckIn().format(VN_DATE_FMT)
                            + ") khi đơn đang CONFIRMED và chưa Check-in");
        }

        EscrowSettlementService.CancellationSettlementResult settlement =
                escrowSettlementService.settleCancelledBooking(
                        booking, REFUND_00, EscrowSettlementService.DEFAULT_EXPERIENCE_REFUND_RATE
                );

        booking.setStatus(BookingStatus.CANCELLED);
        booking.setCancelledAt(nowZoned.toLocalDateTime());
        booking.setRefundRate(REFUND_00);
        booking.setRefundAmount(settlement.totalRefundAmount());
        bookingRepository.save(booking);

        if (settlement.totalRefundAmount().compareTo(BigDecimal.ZERO) > 0) {
            paymentRepository.findFirstByBooking_IdAndStatusOrderByIdDesc(booking.getId(), PaymentStatus.PAID)
                    .ifPresent(p -> {
                        p.setStatus(PaymentStatus.REFUNDED);
                        paymentRepository.save(p);
                    });
        }

        calendarPublisher.publishCalendarUpdate(
                booking.getHomestay().getId(),
                booking.getRoom().getId(),
                booking.getCheckIn(),
                booking.getCheckOut(),
                "ROOM_RELEASED",
                null
        );
        return toFullResponse(booking);
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private Booking findBookingOrThrow(Long bookingId) {
        return bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt phòng id=" + bookingId));
    }

    private String generateUniqueBookingCode(LocalDate checkIn) {
        String datePart = checkIn.format(BOOKING_CODE_DATE);
        for (int attempt = 0; attempt < 20; attempt++) {
            int rand = 1000 + RANDOM.nextInt(9000);
            String code = "AG" + datePart + "-" + rand;
            if (bookingRepository.findByBookingCode(code).isEmpty()) {
                return code;
            }
        }
        return "AG" + datePart + "-" + (System.currentTimeMillis() % 100000);
    }

    public BookingResponse toFullResponse(Booking booking) {
        List<BookingNight> nights = bookingNightRepository.findByBooking_IdOrderByStayDateAsc(booking.getId());
        List<BookingExperience> exps = bookingExperienceRepository.findByBooking_Id(booking.getId());
        return toResponse(booking, nights, exps);
    }

    private BookingResponse toResponse(Booking b, List<BookingNight> nights, List<BookingExperience> exps) {
        return BookingResponse.builder()
                .id(b.getId())
                .bookingCode(b.getBookingCode())
                .customerId(b.getUser().getId())
                .customerName(b.getUser().getFullName())
                .customerEmail(b.getUser().getEmail())
                .customerPhone(b.getUser().getPhone())
                .homestayId(b.getHomestay().getId())
                .homestayName(b.getHomestay().getName())
                .homestaySlug(b.getHomestay().getSlug())
                .roomId(b.getRoom().getId())
                .roomCode(b.getRoom().getRoomCode())
                .roomTypeName(b.getRoom().getRoomType().getName())
                .checkIn(b.getCheckIn())
                .checkOut(b.getCheckOut())
                .nights(b.getNights())
                .guests(b.getGuests())
                .roomRevenue(b.getRoomRevenue())
                .experienceRevenue(b.getExperienceRevenue())
                .voucherCode(b.getVoucher() != null ? b.getVoucher().getCode() : null)
                .voucherDiscount(b.getVoucherDiscount())
                .totalAmount(b.getTotalAmount())
                .status(b.getStatus())
                .holdExpiresAt(b.getHoldExpiresAt())
                .checkedInAt(b.getCheckedInAt())
                .checkedOutAt(b.getCheckedOutAt())
                .cancelledAt(b.getCancelledAt())
                .refundRate(b.getRefundRate())
                .refundAmount(b.getRefundAmount())
                .createdAt(b.getCreatedAt())
                .nightDetails(nights.stream().map(n -> BookingResponse.BookingNightDto.builder()
                        .stayDate(n.getStayDate())
                        .basePrice(n.getBasePrice())
                        .factor(n.getFactor())
                        .nightPrice(n.getNightPrice())
                        .build()).toList())
                .experienceDetails(exps.stream().map(e -> BookingResponse.BookingExperienceDto.builder()
                        .experienceId(e.getExperience().getId())
                        .experienceName(e.getExperience().getName())
                        .quantity(e.getQuantity())
                        .unitPrice(e.getUnitPrice())
                        .subtotal(e.getSubtotal())
                        .build()).toList())
                .build();
    }
}
