package com.angiangstay.module.booking.service;

import com.angiangstay.common.enums.*;
import com.angiangstay.common.exception.*;
import com.angiangstay.common.response.PageResponse;
import com.angiangstay.common.security.*;
import com.angiangstay.module.analytics.service.SecurityLogService;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.repository.UserRepository;
import com.angiangstay.module.auth.service.AuthService;
import com.angiangstay.module.booking.dto.BookingDtos.*;
import com.angiangstay.module.booking.entity.*;
import com.angiangstay.module.booking.repository.*;
import com.angiangstay.module.homestay.entity.*;
import com.angiangstay.module.homestay.repository.*;
import com.angiangstay.module.homestay.service.HomestayService;
import com.angiangstay.module.marketing.entity.Voucher;
import com.angiangstay.module.notification.service.SmtpEmailService;
import com.angiangstay.module.payment.entity.Payment;
import com.angiangstay.module.payment.repository.PaymentRepository;
import com.angiangstay.module.payout.service.EscrowSettlementService;
import com.angiangstay.module.pricing.service.DynamicPricingService;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Slf4j
@Service
@RequiredArgsConstructor
public class BookingHoldService {

    private static final DateTimeFormatter VN_DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy"),
        CODE_DATE = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final BigDecimal REFUND_80 = new BigDecimal("0.80"),
        REFUND_50 = new BigDecimal("0.50"),
        REFUND_00 = new BigDecimal("0.00");
    private final BookingRepository bookingRepository;
    private final BookingNightRepository bookingNightRepository;
    private final BookingExperienceRepository bookingExperienceRepository;
    private final RoomRepository roomRepository;
    private final RoomLockRepository roomLockRepository;
    private final UserRepository userRepository;
    private final PaymentRepository paymentRepository;
    private final DynamicPricingService dynamicPricingService;
    private final EscrowSettlementService escrowSettlementService;
    private final OwnershipChecker ownershipChecker;
    private final SmtpEmailService smtpEmailService;
    private final SecurityLogService securityLogService;
    private final TransactionTemplate txTemplate;

    @Value("${app.booking.hold-duration-minutes:15}")
    private int holdDurationMinutes;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

    @Transactional
    public BookingResponse createBookingHold(CustomUserDetails currentUser, CreateBookingRequest req) {
        return createBookingHold(currentUser, req, "127.0.0.1");
    }

    @Transactional
    public BookingResponse createBookingHold(
        CustomUserDetails currentUser,
        CreateBookingRequest req,
        String clientIp
    ) {
        if (!req.checkOut().isAfter(req.checkIn())) throw new BusinessException(
            "INVALID_DATE_RANGE",
            "Ngày trả phòng phải sau ngày nhận phòng"
        );
        User customer = userRepository
            .findById(currentUser.getId())
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản khách hàng"));
        Room room = roomRepository
            .findById(req.roomId())
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phòng id=" + req.roomId()));
        Homestay hs = room.getRoomType().getHomestay();
        if (
            !Boolean.TRUE.equals(room.getIsActive()) || hs.getApprovalStatus() != ApprovalStatus.APPROVED
        ) throw new BusinessException("ROOM_UNAVAILABLE", "Phòng hiện không mở đặt trực tuyến");
        if (req.guests() > room.getRoomType().getMaxGuests()) throw new BusinessException(
            "EXCEEDS_MAX_GUESTS",
            "Số khách vượt quá sức chứa tối đa (" + room.getRoomType().getMaxGuests() + " khách)"
        );
        if (
            bookingRepository.hasOverlappingBooking(
                room.getId(),
                HomestayService.BLOCKING_BOOKING_STATUSES,
                req.checkIn(),
                req.checkOut()
            )
        ) throw new BookingConflictException("Phòng đã có người giữ chỗ hoặc đặt trong khoảng ngày này");
        if (
            roomLockRepository.existsByRoom_IdAndLockDateGreaterThanEqualAndLockDateLessThan(
                room.getId(),
                req.checkIn(),
                req.checkOut()
            )
        ) throw new BookingConflictException("Phòng đã bị Chủ Homestay khóa lịch trong khoảng ngày này");
        LocalDateTime nowVn = LocalDateTime.now(DynamicPricingService.VN_ZONE);
        var q = dynamicPricingService.quote(
            room,
            req.checkIn(),
            req.checkOut(),
            req.experiences(),
            req.voucherCode(),
            nowVn
        );
        Voucher v = q.voucher();
        if (
            v != null &&
            bookingRepository.existsByUser_IdAndVoucher_IdAndStatusIn(
                customer.getId(),
                v.getId(),
                HomestayService.BLOCKING_BOOKING_STATUSES
            )
        ) throw new BusinessException(
            org.springframework.http.HttpStatus.CONFLICT,
            "VOUCHER_ALREADY_USED_BY_USER",
            "Bạn đã sử dụng mã khuyến mãi " + v.getCode() + " rồi (mỗi khách hàng chỉ dùng 1 lượt)"
        );
        if (v != null && bookingRepository.incrementVoucherUsage(v.getId()) == 0) throw new BusinessException(
            "VOUCHER_OUT_OF_QUOTA",
            "Mã khuyến mãi đã hết lượt sử dụng"
        );
        Booking b = bookingRepository.saveAndFlush(
            Booking.builder()
                .bookingCode(genCode(req.checkIn()))
                .user(customer)
                .homestay(hs)
                .room(room)
                .voucher(v)
                .affiliateId(
                    req.affiliateCode() == null
                        ? null
                        : bookingRepository.findAffiliateIdByCode(req.affiliateCode()).orElse(null)
                )
                .utmSource(req.utmSource())
                .utmMedium(req.utmMedium())
                .utmCampaign(req.utmCampaign())
                .sessionId(req.sessionId())
                .deviceType(req.deviceType())
                .checkIn(req.checkIn())
                .checkOut(req.checkOut())
                .nights(q.nights().size())
                .guests(req.guests())
                .createdAt(nowVn)
                .roomRevenue(q.roomRevenue())
                .experienceRevenue(q.experienceRevenue())
                .voucherDiscount(q.voucherDiscount())
                .totalAmount(q.total())
                .status(BookingStatus.PENDING_HOLD)
                .holdExpiresAt(nowVn.plusMinutes(holdDurationMinutes))
                .isDemo(false)
                .build()
        );
        var nights = bookingNightRepository.saveAll(
            q
                .nights()
                .stream()
                .map(n ->
                    BookingNight.builder()
                        .booking(b)
                        .room(room)
                        .stayDate(n.stayDate())
                        .basePrice(n.basePrice())
                        .factor(n.factor())
                        .nightPrice(n.nightPrice())
                        .build()
                )
                .toList()
        );
        var exps = bookingExperienceRepository.saveAll(
            q
                .lines()
                .stream()
                .map(l ->
                    BookingExperience.builder()
                        .booking(b)
                        .experience(l.experience())
                        .quantity(l.quantity())
                        .unitPrice(DynamicPricingService.roundVnd(l.experience().getPrice()))
                        .subtotal(l.calc().subtotal())
                        .marginRateSnapshot(l.experience().getMarginRate())
                        .platformMargin(l.calc().platformMargin())
                        .build()
                )
                .toList()
        );
        if (
            bookingRepository.countByUser_IdAndCreatedAtAfter(customer.getId(), nowVn.minusMinutes(10)) >= 3
        ) {
            securityLogService.recordEvent(
                "BOOKING_SPAM",
                customer.getId(),
                customer.getRole().name(),
                ClientIpResolver.sanitizeOrDefault(clientIp),
                "/api/v1/bookings",
                "Tài khoản " + customer.getEmail() + " tạo từ 3 đơn giữ chỗ trở lên trong 10 phút"
            );
        }
        return toResponse(b, nights, exps);
    }

    @Scheduled(fixedRate = 60_000)
    public void releaseExpiredHolds() {
        for (Booking b : bookingRepository.findByStatusAndHoldExpiresAtBefore(
            BookingStatus.PENDING_HOLD,
            LocalDateTime.now(DynamicPricingService.VN_ZONE)
        )) {
            try {
                txTemplate.executeWithoutResult(s -> expireSingleHold(b.getId()));
            } catch (Exception ex) {
                log.error("Lỗi nhả giữ chỗ bookingId={}", b.getId(), ex);
            }
        }
    }

    @Transactional
    public boolean expireSingleHold(Long id) {
        Booking b = bookingRepository.findById(id).orElse(null);
        if (b == null || b.getStatus() != BookingStatus.PENDING_HOLD) return false;
        b.setStatus(BookingStatus.EXPIRED);
        bookingRepository.save(b);
        if (b.getVoucher() != null) bookingRepository.decrementVoucherUsage(b.getVoucher().getId());
        for (Payment p : paymentRepository.findByBooking_Id(b.getId()))
            if (p.getStatus() == PaymentStatus.PENDING) {
                p.setStatus(PaymentStatus.FAILED);
                paymentRepository.save(p);
            }
        return true;
    }

    @Transactional(readOnly = true)
    public PageResponse<BookingResponse> listMyBookings(CustomUserDetails u, Pageable p) {
        return PageResponse.from(
            bookingRepository.findByUser_IdOrderByCreatedAtDesc(u.getId(), p).map(this::toFullResponse)
        );
    }

    @Transactional(readOnly = true)
    public PageResponse<BookingResponse> listHostBookings(
        CustomUserDetails u,
        BookingStatus status,
        String q,
        Pageable p
    ) {
        if (u.getRole() != Role.HOST) throw new UnauthorizedAccessException(
            "Chỉ Chủ Homestay mới xem được danh sách đơn của mình"
        );
        String term = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        if (term.length() > 100) term = term.substring(0, 100);
        return PageResponse.from(
            bookingRepository
                .searchHostBookings(
                    u.getId(),
                    status != null ? List.of(status) : List.of(BookingStatus.values()),
                    "%" + term + "%",
                    "%" + AuthService.normalizePhone(term) + "%",
                    p
                )
                .map(this::toFullResponse)
        );
    }

    @Transactional(readOnly = true)
    public BookingResponse getBookingDetail(CustomUserDetails u, Long id) {
        Booking b = findBooking(id);
        ownershipChecker.assertCanAccessBooking(u, b);
        return toFullResponse(b);
    }

    public static BigDecimal computeRoomRefundRate(LocalDate checkIn, ZonedDateTime cancelAt) {
        long sec = Duration.between(
            cancelAt.withZoneSameInstant(DynamicPricingService.VN_ZONE),
            checkIn.atTime(14, 0).atZone(DynamicPricingService.VN_ZONE)
        ).getSeconds();
        return sec >= 72L * 3600L ? REFUND_80 : sec >= 24L * 3600L ? REFUND_50 : REFUND_00;
    }

    @Transactional
    public BookingResponse cancelBooking(CustomUserDetails u, Long id) {
        return cancelBooking(u, id, "127.0.0.1");
    }

    @Transactional
    public BookingResponse cancelBooking(CustomUserDetails u, Long id, String clientIp) {
        String safeIp = ClientIpResolver.sanitizeOrDefault(clientIp);
        Booking b = findBooking(id);
        ownershipChecker.assertCustomerOwnsBooking(u, b);
        if (b.getStatus() == BookingStatus.PENDING_HOLD) {
            b.setStatus(BookingStatus.CANCELLED);
            b.setCancelledAt(LocalDateTime.now(DynamicPricingService.VN_ZONE));
            bookingRepository.save(b);
            if (b.getVoucher() != null) bookingRepository.decrementVoucherUsage(b.getVoucher().getId());
            for (Payment p : paymentRepository.findByBooking_Id(b.getId())) {
                if (p.getStatus() == PaymentStatus.PENDING) {
                    p.setStatus(PaymentStatus.FAILED);
                    paymentRepository.save(p);
                }
            }
            if (
                bookingRepository.countByUser_IdAndStatusAndCancelledAtAfter(
                    u.getId(),
                    BookingStatus.CANCELLED,
                    LocalDateTime.now(DynamicPricingService.VN_ZONE).minusHours(24)
                ) >= 2
            ) {
                securityLogService.recordEvent(
                    "ABNORMAL_CANCELLATION",
                    u.getId(),
                    u.getRole().name(),
                    safeIp,
                    "/api/v1/bookings/" + b.getId() + "/cancel",
                    "Tài khoản " + b.getUser().getEmail() + " hủy từ 2 đơn trở lên trong 24 giờ"
                );
            }
            return toFullResponse(b);
        }
        if (b.getStatus() != BookingStatus.CONFIRMED) throw new BusinessException(
            "BOOKING_CANNOT_CANCEL",
            "Chỉ có thể hủy đơn ở trạng thái PENDING_HOLD hoặc CONFIRMED"
        );
        if (b.getCheckedInAt() != null) throw new BusinessException(
            "BOOKING_ALREADY_CHECKED_IN",
            "Không thể hủy đơn sau khi đã Check-in"
        );
        ZonedDateTime now = ZonedDateTime.now(DynamicPricingService.VN_ZONE);
        applyPaidCancellation(b, computeRoomRefundRate(b.getCheckIn(), now), now.toLocalDateTime());
        if (
            bookingRepository.countByUser_IdAndStatusAndCancelledAtAfter(
                u.getId(),
                BookingStatus.CANCELLED,
                now.toLocalDateTime().minusHours(24)
            ) >= 2
        ) {
            securityLogService.recordEvent(
                "ABNORMAL_CANCELLATION",
                u.getId(),
                u.getRole().name(),
                safeIp,
                "/api/v1/bookings/" + b.getId() + "/cancel",
                "Tài khoản " + b.getUser().getEmail() + " hủy từ 2 đơn trở lên trong 24 giờ"
            );
        }
        return toFullResponse(b);
    }

    @Transactional
    public BookingResponse checkIn(CustomUserDetails u, Long id) {
        Booking b = findBooking(id);
        ownershipChecker.assertHostOwnsHomestay(u, b.getHomestay());
        if (b.getStatus() != BookingStatus.CONFIRMED) throw new BusinessException(
            "INVALID_STATUS_FOR_CHECKIN",
            "Chỉ được Check-in cho đơn CONFIRMED"
        );
        if (b.getCheckedInAt() != null) throw new BusinessException(
            "ALREADY_CHECKED_IN",
            "Đơn hàng này đã Check-in trước đó"
        );
        b.setCheckedInAt(LocalDateTime.now(DynamicPricingService.VN_ZONE));
        b.setCheckedInBy(
            userRepository
                .findById(u.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản Host"))
        );
        return toFullResponse(bookingRepository.save(b));
    }

    @Transactional
    public BookingResponse checkOut(CustomUserDetails u, Long id) {
        Booking b = findBooking(id);
        ownershipChecker.assertHostOwnsHomestay(u, b.getHomestay());
        if (b.getStatus() != BookingStatus.CONFIRMED) throw new BusinessException(
            "INVALID_STATUS_FOR_CHECKOUT",
            "Chỉ được Check-out cho đơn CONFIRMED"
        );
        if (b.getCheckedInAt() == null) throw new BusinessException(
            "NOT_CHECKED_IN_YET",
            "Cần Check-in trước khi Check-out"
        );
        b.setCheckedOutAt(LocalDateTime.now(DynamicPricingService.VN_ZONE));
        b.setStatus(BookingStatus.COMPLETED);
        bookingRepository.save(b);
        escrowSettlementService.settleCompletedStay(b);
        smtpEmailService.sendTemplateEmail(
            b,
            b.getUser().getEmail(),
            "[ThatSon Trails] Cảm ơn bạn đã lưu trú — Mời đánh giá đơn " + b.getBookingCode(),
            EmailType.REVIEW_REQUEST,
            Map.of(
                "customerName",
                b.getUser().getFullName(),
                "homestayName",
                b.getHomestay().getName(),
                "bookingCode",
                b.getBookingCode(),
                "reviewUrl",
                frontendUrl + "/account?review=" + b.getId()
            )
        );
        return toFullResponse(b);
    }

    @Transactional
    public BookingResponse markNoShow(CustomUserDetails u, Long id) {
        Booking b = findBooking(id);
        ownershipChecker.assertHostOwnsHomestay(u, b.getHomestay());
        ZonedDateTime now = ZonedDateTime.now(DynamicPricingService.VN_ZONE);
        if (
            b.getStatus() != BookingStatus.CONFIRMED ||
            b.getCheckedInAt() != null ||
            now.isBefore(b.getCheckIn().atTime(22, 0).atZone(DynamicPricingService.VN_ZONE))
        ) throw new BusinessException(
            "NOSHOW_NOT_ALLOWED",
            "Chỉ được ghi nhận No-show sau 22:00 ngày check-in (" + b.getCheckIn().format(VN_DATE_FMT) + ")"
        );
        applyPaidCancellation(b, REFUND_00, now.toLocalDateTime());
        return toFullResponse(b);
    }

    private void applyPaidCancellation(Booking b, BigDecimal rate, LocalDateTime at) {
        BigDecimal refund = escrowSettlementService.settleCancelledBooking(b, rate);
        b.setStatus(BookingStatus.CANCELLED);
        b.setCancelledAt(at);
        b.setRefundRate(rate);
        b.setRefundAmount(refund);
        bookingRepository.save(b);
        if (refund.compareTo(BigDecimal.ZERO) > 0) paymentRepository
            .findFirstByBooking_IdAndStatusOrderByIdDesc(b.getId(), PaymentStatus.PAID)
            .ifPresent(p -> {
                p.setStatus(PaymentStatus.REFUNDED);
                paymentRepository.save(p);
            });
    }

    private Booking findBooking(Long id) {
        return bookingRepository
            .findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt phòng id=" + id));
    }

    private String genCode(LocalDate in) {
        String pre = "AG" + in.format(CODE_DATE) + "-";
        for (int i = 0; i < 20; i++) {
            String c = pre + (1000 + RANDOM.nextInt(9000));
            if (!bookingRepository.existsByBookingCode(c)) return c;
        }
        return pre + (System.currentTimeMillis() % 100000);
    }

    public BookingResponse toFullResponse(Booking b) {
        return toResponse(
            b,
            bookingNightRepository.findByBooking_IdOrderByStayDateAsc(b.getId()),
            bookingExperienceRepository.findByBooking_Id(b.getId())
        );
    }

    private BookingResponse toResponse(Booking b, List<BookingNight> nights, List<BookingExperience> exps) {
        User u = b.getUser();
        Homestay h = b.getHomestay();
        return BookingResponse.builder()
            .id(b.getId())
            .bookingCode(b.getBookingCode())
            .customerId(u.getId())
            .customerName(u.getFullName())
            .customerEmail(u.getEmail())
            .customerPhone(u.getPhone())
            .homestayId(h.getId())
            .homestayName(h.getName())
            .homestaySlug(h.getSlug())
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
            .nightDetails(
                nights
                    .stream()
                    .map(n ->
                        new BookingResponse.BookingNightDto(
                            n.getStayDate(),
                            n.getBasePrice(),
                            n.getFactor(),
                            n.getNightPrice()
                        )
                    )
                    .toList()
            )
            .experienceDetails(
                exps
                    .stream()
                    .map(e ->
                        new BookingResponse.BookingExperienceDto(
                            e.getExperience().getId(),
                            e.getExperience().getName(),
                            e.getQuantity(),
                            e.getUnitPrice(),
                            e.getSubtotal()
                        )
                    )
                    .toList()
            )
            .build();
    }
}
