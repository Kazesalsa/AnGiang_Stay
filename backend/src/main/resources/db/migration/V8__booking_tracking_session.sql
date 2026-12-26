-- V8: Persist checkout session_id & device_type on bookings for server-side booking_confirmed tracking (#71)
ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS session_id VARCHAR(80) NULL,
    ADD COLUMN IF NOT EXISTS device_type VARCHAR(20) NULL;
