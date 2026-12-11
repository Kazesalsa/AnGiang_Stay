package com.angiangstay.module.booking.websocket;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Phát sự kiện WebSocket STOMP cập nhật lịch phòng thời gian thực tới tất cả người dùng
 * đang xem phòng hoặc Homestay (lớp hiển thị; chống trùng lịch tuyệt đối do PostgreSQL quyết định).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class CalendarRealtimePublisher {

    private final SimpMessagingTemplate messagingTemplate;

    public void publishCalendarUpdate(
            Long homestayId,
            Long roomId,
            LocalDate checkIn,
            LocalDate checkOut,
            String eventType,
            LocalDateTime holdExpiresAt
    ) {
        CalendarUpdateEvent payload = CalendarUpdateEvent.builder()
                .homestayId(homestayId)
                .roomId(roomId)
                .checkIn(checkIn)
                .checkOut(checkOut)
                .eventType(eventType)
                .holdExpiresAt(holdExpiresAt)
                .emittedAt(LocalDateTime.now())
                .build();
        try {
            messagingTemplate.convertAndSend("/topic/rooms/" + roomId, payload);
            messagingTemplate.convertAndSend("/topic/homestays/" + homestayId, payload);
        } catch (Exception ex) {
            log.warn("Không thể phát WebSocket cho roomId={}: {}", roomId, ex.getMessage());
        }
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CalendarUpdateEvent {
        private Long homestayId;
        private Long roomId;
        private LocalDate checkIn;
        private LocalDate checkOut;
        /**
         * ROOM_HELD | ROOM_CONFIRMED | ROOM_RELEASED | ROOM_LOCKED
         */
        private String eventType;
        private LocalDateTime holdExpiresAt;
        private LocalDateTime emittedAt;
    }
}
