package com.angiangstay.common.enums;

/**
 * 05 loại sự kiện giám sát an toàn vận hành (security_logs).
 */
public enum SecurityEventType {
    BRUTE_FORCE,
    WEBHOOK_SIGNATURE_ERROR,
    BOOKING_SPAM,
    ABNORMAL_CANCELLATION,
    UNAUTHORIZED_ACCESS
}
