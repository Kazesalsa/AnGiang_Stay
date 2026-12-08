package com.angiangstay.module.tracking.repository;

import com.angiangstay.module.tracking.entity.TrackingEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TrackingEventRepository extends JpaRepository<TrackingEvent, Long> {

    List<TrackingEvent> findBySessionIdOrderByEventTimeAsc(String sessionId);
}
