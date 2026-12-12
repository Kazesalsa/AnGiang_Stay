package com.angiangstay.module.tracking.repository;

import com.angiangstay.module.tracking.entity.TrackingEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TrackingEventRepository extends JpaRepository<TrackingEvent, Long> {

    List<TrackingEvent> findBySessionIdOrderByEventTimeAsc(String sessionId);

    Optional<TrackingEvent> findFirstByBooking_IdOrderByEventTimeDesc(Long bookingId);
}
