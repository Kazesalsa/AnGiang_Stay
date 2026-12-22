package com.angiangstay.common.security;

import com.angiangstay.common.enums.Role;
import com.angiangstay.common.exception.UnauthorizedAccessException;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.homestay.entity.Homestay;
import org.springframework.stereotype.Component;

@Component
public class OwnershipChecker {

    public void assertHostOwnsHomestay(CustomUserDetails u, Homestay h) {
        if (
            u.getRole() != Role.ADMIN && (u.getRole() != Role.HOST || !h.getHost().getId().equals(u.getId()))
        ) throw new UnauthorizedAccessException("Bạn không có quyền thao tác trên Homestay này");
    }

    public void assertCustomerOwnsBooking(CustomUserDetails u, Booking b) {
        if (!b.getUser().getId().equals(u.getId())) throw new UnauthorizedAccessException(
            "Bạn không có quyền thao tác trên đơn đặt phòng này"
        );
    }

    public void assertCanAccessBooking(CustomUserDetails u, Booking b) {
        if (u.getRole() == Role.ADMIN || b.getUser().getId().equals(u.getId())) return;
        if (
            u.getRole() != Role.HOST || !b.getHomestay().getHost().getId().equals(u.getId())
        ) throw new UnauthorizedAccessException("Bạn không có quyền xem đơn đặt phòng này");
    }
}
