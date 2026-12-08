package com.angiangstay.common.security;

import com.angiangstay.common.enums.Role;
import com.angiangstay.common.enums.SecurityEventType;
import com.angiangstay.common.exception.UnauthorizedAccessException;
import com.angiangstay.module.auth.entity.User;
import com.angiangstay.module.auth.repository.UserRepository;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.homestay.entity.Homestay;
import com.angiangstay.module.securitylog.service.SecurityLogService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Kiểm tra quyền sở hữu tài nguyên (Ownership / chống IDOR) cho 03 Role: CUSTOMER, HOST, ADMIN.
 * Mọi vi phạm đều tự động ghi security_logs loại UNAUTHORIZED_ACCESS trước khi trả HTTP 403.
 */
@Component
@RequiredArgsConstructor
public class OwnershipChecker {

    private final SecurityLogService securityLogService;
    private final UserRepository userRepository;

    public void assertHostOwnsHomestay(CustomUserDetails currentUser, Homestay homestay, HttpServletRequest request) {
        if (currentUser.getRole() == Role.ADMIN) {
            return;
        }
        if (currentUser.getRole() != Role.HOST || !homestay.getHost().getId().equals(currentUser.getId())) {
            logAndThrow(currentUser, request,
                    "Vi phạm IDOR: userId=" + currentUser.getId() + " truy cập Homestay id=" + homestay.getId() + " không thuộc sở hữu");
        }
    }

    public void assertCustomerOwnsBooking(CustomUserDetails currentUser, Booking booking, HttpServletRequest request) {
        if (currentUser.getRole() == Role.ADMIN) {
            return;
        }
        if (!booking.getUser().getId().equals(currentUser.getId())) {
            logAndThrow(currentUser, request,
                    "Vi phạm IDOR: userId=" + currentUser.getId() + " thao tác trên đơn bookingCode=" + booking.getBookingCode() + " của khách khác");
        }
    }

    public void assertCanAccessBooking(CustomUserDetails currentUser, Booking booking, HttpServletRequest request) {
        if (currentUser.getRole() == Role.ADMIN) {
            return;
        }
        boolean isBookingCustomer = booking.getUser().getId().equals(currentUser.getId());
        boolean isHomestayHost = currentUser.getRole() == Role.HOST
                && booking.getHomestay().getHost().getId().equals(currentUser.getId());
        if (!isBookingCustomer && !isHomestayHost) {
            logAndThrow(currentUser, request,
                    "Vi phạm IDOR: userId=" + currentUser.getId() + " xem đơn bookingCode=" + booking.getBookingCode() + " không liên quan");
        }
    }

    private void logAndThrow(CustomUserDetails currentUser, HttpServletRequest request, String detail) {
        User actor = userRepository.findById(currentUser.getId()).orElse(null);
        securityLogService.log(
                SecurityEventType.UNAUTHORIZED_ACCESS,
                actor,
                currentUser.getRole().name(),
                request,
                detail
        );
        throw new UnauthorizedAccessException("Bạn không có quyền truy cập tài nguyên này");
    }
}
