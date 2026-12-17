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
import com.angiangstay.module.experience.entity.Experience;
import com.angiangstay.module.experience.repository.ExperienceRepository;
import com.angiangstay.module.homestay.entity.Homestay;
import com.angiangstay.module.homestay.entity.Room;
import com.angiangstay.module.homestay.repository.RoomLockRepository;
import com.angiangstay.module.homestay.repository.RoomRepository;
import com.angiangstay.module.homestay.service.HomestayService;
import com.angiangstay.module.marketing.entity.Voucher;
import com.angiangstay.module.marketing.repository.VoucherRepository;
import com.angiangstay.module.notification.service.SmtpEmailService;
import com.angiangstay.module.payment.entity.Payment;
import com.angiangstay.module.payment.repository.PaymentRepository;
import com.angiangstay.module.payout.service.EscrowSettlementService;
import com.angiangstay.module.pricing.dto.NightPriceBreakdown;
import com.angiangstay.module.pricing.dto.PricePreviewRequest;
import com.angiangstay.module.pricing.service.DynamicPricingService;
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
    private final PaymentRepository paymentRepository;
    private final DynamicPricingService dynamicPricingService;
    private final EscrowSettlementService escrowSettlementService;
    private final OwnershipChecker ownershipChecker;
    private final SmtpEmailService smtpEmailService;

    @Value("${app.booking.hold-duration-minutes:15}")
    private int holdDurationMinutes;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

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
                    "Số khách vượt quá sức chứa tối đa (" + room.getRoomType().getMaxGuests() + " khách)");
        }
        if (bookingRepository.hasOverlappingBooking(
                room.getId(), HomestayService.BLOCKING_BOOKING_STATUSES, request.getCheckIn(), request.getCheckOut())) {
            throw new BookingConflictException("Phòng đã có người giữ chỗ hoặc đặt trong khoảng ngày này");
        }
        if (roomLockRepository.existsByRoom_IdAndLockDateGreaterThanEqualAndLockDateLessThan(
                room.getId(), request.getCheckIn(), request.getCheckOut())) {
            throw new BookingConflictException("Phòng đã bị Chủ Homestay khóa lịch trong khoảng ngày này");
        }

        List<NightPriceBreakdown> nightBreakdowns = dynamicPricingService.calculateStayNights(
                request.getCheckIn(), request.getCheckOut(), room.getRoomType().getBasePrice(), homestay.getZone().getId()
        );
        BigDecimal roomRevenue = nightBreakdowns.stream()
                .map(NightPriceBreakdown::getNightPrice)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<BookingExperience> pendingExperiences = new ArrayList<>();
        BigDecimal experienceRevenue = BigDecimal.ZERO;
        if (request.getExperiences() != null) {
            for (PricePreviewRequest.ExperienceItemRequest item : request.getExperiences()) {
                Experience exp = experienceRepository.findById(item.getExperienceId())
                        .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                        .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy trải nghiệm id=" + item.getExperienceId()));
                var calc = dynamicPricingService.calculateExperienceItem(exp.getPrice(), item.getQuantity(), exp.getMarginRate());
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

        Booking savedBooking = bookingRepository.saveAndFlush(Booking.builder()
                .bookingCode(generateUniqueBookingCode(request.getCheckIn()))
                .user(customer)
                .homestay(homestay)
                .room(room)
                .voucher(voucher)
                .checkIn(request.getCheckIn())
                .checkOut(request.getCheckOut())
                .nights(nightBreakdowns.size())
                .guests(request.getGuests())
                .createdAt(nowVn)
                .roomRevenue(roomRevenue)
                .experienceRevenue(experienceRevenue)
                .voucherDiscount(voucherDiscount)
                .totalAmount(roomRevenue.add(experienceRevenue).subtract(voucherDiscount))
                .status(BookingStatus.PENDING_HOLD)
                .holdExpiresAt(nowVn.plusMinutes(holdDurationMinutes))
                .isDemo(false)
                .build());

        List<BookingNight> nightEntities = nightBreakdowns.stream()
                .map(nb -> BookingNight.builder()
                        .booking(savedBooking)
                        .room(room)
                        .stayDate(nb.getStayDate())
                        .basePrice(nb.getBasePrice())
                        .factor(nb.getFactor())
                        .nightPrice(nb.getNightPrice())
                        .build())
                .toList();
        bookingNightRepository.saveAll(nightEntities);

        if (!pendingExperiences.isEmpty()) {
            pendingExperiences.forEach(be -> be.setBooking(savedBooking));
            bookingExperienceRepository.saveAll(pendingExperiences);
        }

        return toResponse(savedBooking, nightEntities, pendingExperiences);
    }

    @Transactional
    public boolean expireSingleHold(Long bookingId) {
        Booking booking = bookingRepository.findById(bookingId).orElse(null);
        if (booking == null || booking.getStatus() != BookingStatus.PENDING_HOLD) {
            return false;
        }
        booking.setStatus(BookingStatus.EXPIRED);
        bookingRepository.save(booking);

        if (booking.getVoucher() != null) {
            Voucher v = booking.getVoucher();
            v.setUsedCount(Math.max(0, v.getUsedCount() - 1));
            voucherRepository.save(v);
        }

        for (Payment p : paymentRepository.findByBooking_Id(booking.getId())) {
            if (p.getStatus() == PaymentStatus.PENDING) {
                p.setStatus(PaymentStatus.FAILED);
                paymentRepository.save(p);
            }
        }
        return true;
    }

    @Transactional(readOnly = true)
    public PageResponse<BookingResponse> listMyBookings(CustomUserDetails currentUser, Pageable pageable) {
        return PageResponse.from(
                bookingRepository.findByUser_IdOrderByCreatedAtDesc(currentUser.getId(), pageable).map(this::toFullResponse)
        );
    }

    @Transactional(readOnly = true)
    public BookingResponse getBookingDetail(CustomUserDetails currentUser, Long bookingId) {
        Booking booking = findBookingOrThrow(bookingId);
        ownershipChecker.assertCanAccessBooking(currentUser, booking);
        return toFullResponse(booking);
    }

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

    @Transactional
    public BookingResponse cancelBooking(CustomUserDetails currentUser, Long bookingId) {
        Booking booking = findBookingOrThrow(bookingId);
        ownershipChecker.assertCustomerOwnsBooking(currentUser, booking);

        if (booking.getStatus() == BookingStatus.PENDING_HOLD) {
            expireSingleHold(booking.getId());
            return toFullResponse(findBookingOrThrow(bookingId));
        }
        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new BusinessException("BOOKING_CANNOT_CANCEL",
                    "Chỉ có thể hủy đơn ở trạng thái PENDING_HOLD hoặc CONFIRMED");
        }
        if (booking.getCheckedInAt() != null) {
            throw new BusinessException("BOOKING_ALREADY_CHECKED_IN", "Không thể hủy đơn sau khi đã Check-in");
        }

        ZonedDateTime nowZoned = ZonedDateTime.now(DynamicPricingService.VN_ZONE);
        BigDecimal roomRefundRate = computeRoomRefundRate(booking.getCheckIn(), nowZoned);
        applyPaidCancellation(booking, roomRefundRate, nowZoned.toLocalDateTime());
        return toFullResponse(booking);
    }

    @Transactional(readOnly = true)
    public PageResponse<BookingResponse> listHostBookings(CustomUserDetails currentUser, Pageable pageable) {
        if (currentUser.getRole() == Role.ADMIN) {
            return PageResponse.from(bookingRepository.findAll(pageable).map(this::toFullResponse));
        }
        return PageResponse.from(
                bookingRepository.findByHomestay_Host_IdOrderByCreatedAtDesc(currentUser.getId(), pageable).map(this::toFullResponse)
        );
    }

    @Transactional
    public BookingResponse checkIn(CustomUserDetails currentUser, Long bookingId) {
        Booking booking = findBookingOrThrow(bookingId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, booking.getHomestay());

        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new BusinessException("INVALID_STATUS_FOR_CHECKIN", "Chỉ được Check-in cho đơn CONFIRMED");
        }
        if (booking.getCheckedInAt() != null) {
            throw new BusinessException("ALREADY_CHECKED_IN", "Đơn hàng này đã Check-in trước đó");
        }

        User host = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản Host"));
        booking.setCheckedInAt(LocalDateTime.now(DynamicPricingService.VN_ZONE));
        booking.setCheckedInBy(host);
        return toFullResponse(bookingRepository.save(booking));
    }

    @Transactional
    public BookingResponse checkOut(CustomUserDetails currentUser, Long bookingId) {
        Booking booking = findBookingOrThrow(bookingId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, booking.getHomestay());

        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new BusinessException("INVALID_STATUS_FOR_CHECKOUT", "Chỉ được Check-out cho đơn CONFIRMED");
        }
        if (booking.getCheckedInAt() == null) {
            throw new BusinessException("NOT_CHECKED_IN_YET", "Cần Check-in trước khi Check-out");
        }

        booking.setCheckedOutAt(LocalDateTime.now(DynamicPricingService.VN_ZONE));
        booking.setStatus(BookingStatus.COMPLETED);
        bookingRepository.save(booking);

        escrowSettlementService.settleCompletedStay(booking);

        smtpEmailService.sendTemplateEmail(
                booking,
                booking.getUser().getEmail(),
                "[ThatSon Trails] Cảm ơn bạn đã lưu trú — Mời đánh giá đơn " + booking.getBookingCode(),
                EmailType.REVIEW_REQUEST,
                Map.of(
                        "customerName", booking.getUser().getFullName(),
                        "homestayName", booking.getHomestay().getName(),
                        "bookingCode", booking.getBookingCode(),
                        "reviewUrl", frontendUrl + "/bookings/" + booking.getId() + "/review"
                )
        );
        return toFullResponse(booking);
    }

    @Transactional
    public BookingResponse markNoShow(CustomUserDetails currentUser, Long bookingId) {
        Booking booking = findBookingOrThrow(bookingId);
        ownershipChecker.assertHostOwnsHomestay(currentUser, booking.getHomestay());

        ZonedDateTime nowVn = ZonedDateTime.now(DynamicPricingService.VN_ZONE);
        ZonedDateTime threshold = booking.getCheckIn().atTime(22, 0, 0).atZone(DynamicPricingService.VN_ZONE);
        if (booking.getStatus() != BookingStatus.CONFIRMED
                || booking.getCheckedInAt() != null
                || nowVn.isBefore(threshold)) {
            throw new BusinessException("NOSHOW_NOT_ALLOWED",
                    "Chỉ được ghi nhận No-show sau 22:00 ngày check-in (" + booking.getCheckIn().format(VN_DATE_FMT) + ")");
        }

        applyPaidCancellation(booking, REFUND_00, nowVn.toLocalDateTime());
        return toFullResponse(booking);
    }

    private void applyPaidCancellation(Booking booking, BigDecimal roomRefundRate, LocalDateTime cancelledAt) {
        BigDecimal totalRefundAmount = escrowSettlementService.settleCancelledBooking(booking, roomRefundRate);

        booking.setStatus(BookingStatus.CANCELLED);
        booking.setCancelledAt(cancelledAt);
        booking.setRefundRate(roomRefundRate);
        booking.setRefundAmount(totalRefundAmount);
        bookingRepository.save(booking);

        if (totalRefundAmount.compareTo(BigDecimal.ZERO) > 0) {
            paymentRepository.findFirstByBooking_IdAndStatusOrderByIdDesc(booking.getId(), PaymentStatus.PAID)
                    .ifPresent(p -> {
                        p.setStatus(PaymentStatus.REFUNDED);
                        paymentRepository.save(p);
                    });
        }
    }

    private Booking findBookingOrThrow(Long bookingId) {
        return bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt phòng id=" + bookingId));
    }

    private String generateUniqueBookingCode(LocalDate checkIn) {
        String datePart = checkIn.format(BOOKING_CODE_DATE);
        for (int attempt = 0; attempt < 20; attempt++) {
            String code = "AG" + datePart + "-" + (1000 + RANDOM.nextInt(9000));
            if (bookingRepository.findByBookingCode(code).isEmpty()) {
                return code;
            }
        }
        return "AG" + datePart + "-" + (System.currentTimeMillis() % 100000);
    }

    public BookingResponse toFullResponse(Booking booking) {
        return toResponse(
                booking,
                bookingNightRepository.findByBooking_IdOrderByStayDateAsc(booking.getId()),
                bookingExperienceRepository.findByBooking_Id(booking.getId())
        );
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
