package com.angiangstay.common.security;

import com.angiangstay.common.enums.Role;
import com.angiangstay.common.exception.UnauthorizedAccessException;
import com.angiangstay.module.booking.entity.Booking;
import com.angiangstay.module.homestay.entity.Homestay;
import org.springframework.stereotype.Component;

@Component
public class OwnershipChecker {

    public void assertHostOwnsHomestay(CustomUserDetails currentUser, Homestay homestay) {
        if (currentUser.getRole() == Role.ADMIN) {
            return;
        }
        if (currentUser.getRole() != Role.HOST || !homestay.getHost().getId().equals(currentUser.getId())) {
            throw new UnauthorizedAccessException("Bạn không có quyền thao tác trên Homestay này");
        }
    }

    public void assertCustomerOwnsBooking(CustomUserDetails currentUser, Booking booking) {
        if (currentUser.getRole() == Role.ADMIN) {
            return;
        }
        if (!booking.getUser().getId().equals(currentUser.getId())) {
            throw new UnauthorizedAccessException("Bạn không có quyền thao tác trên đơn đặt phòng này");
        }
    }

    public void assertCanAccessBooking(CustomUserDetails currentUser, Booking booking) {
        if (currentUser.getRole() == Role.ADMIN) {
            return;
        }
        boolean isOwner = booking.getUser().getId().equals(currentUser.getId());
        boolean isHost = currentUser.getRole() == Role.HOST
                && booking.getHomestay().getHost().getId().equals(currentUser.getId());
        if (!isOwner && !isHost) {
            throw new UnauthorizedAccessException("Bạn không có quyền xem đơn đặt phòng này");
        }
    }
}
