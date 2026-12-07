-- ============================================================================
-- V2__init_schema.sql — ANGIANGSTAY DATABASE SCHEMA (PostgreSQL 16)
-- 23 Tables | 03 Roles (CUSTOMER, HOST, ADMIN) | btree_gist Anti-Double-Booking
-- Prerequisite: V1__enable_extensions.sql (CREATE EXTENSION IF NOT EXISTS btree_gist;)
-- ============================================================================

-- ============================================================================
-- 1. ENUM TYPES
-- ============================================================================
CREATE TYPE user_role AS ENUM ('CUSTOMER', 'HOST', 'ADMIN');
CREATE TYPE zone_code AS ENUM ('CHAU_DOC', 'TINH_BIEN', 'TRI_TON', 'LONG_XUYEN');
CREATE TYPE booking_status AS ENUM ('PENDING_HOLD', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'EXPIRED');
CREATE TYPE payment_status AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED');
CREATE TYPE payout_status AS ENUM ('PENDING', 'PAID');
CREATE TYPE payout_type AS ENUM ('COMPLETED_STAY', 'CANCELLATION_RETAINED');
CREATE TYPE email_type AS ENUM ('E_CONTRACT', 'CHECKIN_GUIDE', 'TOUR_UPSELL', 'REVIEW_REQUEST');
CREATE TYPE security_event_type AS ENUM (
    'BRUTE_FORCE',
    'WEBHOOK_SIGNATURE_ERROR',
    'BOOKING_SPAM',
    'ABNORMAL_CANCELLATION',
    'UNAUTHORIZED_ACCESS'
);
CREATE TYPE device_type AS ENUM ('DESKTOP', 'MOBILE', 'TABLET');

-- ============================================================================
-- 2. NHÓM 1 — TÀI KHOẢN, PHÂN KHU & DANH MỤC LƯU TRÚ (6 BẢNG)
-- ============================================================================
CREATE TABLE users (
    id                  BIGSERIAL PRIMARY KEY,
    email               VARCHAR(150) NOT NULL UNIQUE,
    password_hash       VARCHAR(255) NOT NULL,
    full_name           VARCHAR(150) NOT NULL,
    phone               VARCHAR(20)  NOT NULL,
    role                user_role    NOT NULL DEFAULT 'CUSTOMER',
    token_version       INT          NOT NULL DEFAULT 1 CHECK (token_version >= 1),
    is_locked           BOOLEAN      NOT NULL DEFAULT FALSE,
    failed_login_count  INT          NOT NULL DEFAULT 0 CHECK (failed_login_count >= 0),
    locked_until        TIMESTAMP    NULL,
    created_at          TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE TABLE zones (
    id          BIGSERIAL PRIMARY KEY,
    code        zone_code     NOT NULL UNIQUE,
    name        VARCHAR(100)  NOT NULL,
    center_lat  DECIMAL(9,6)  NOT NULL,
    center_lng  DECIMAL(9,6)  NOT NULL
);

CREATE TABLE attractions (
    id          BIGSERIAL PRIMARY KEY,
    zone_id     BIGINT        NOT NULL REFERENCES zones(id) ON DELETE RESTRICT,
    name        VARCHAR(150)  NOT NULL,
    category    VARCHAR(50)   NOT NULL,
    lat         DECIMAL(9,6)  NOT NULL,
    lng         DECIMAL(9,6)  NOT NULL
);

CREATE TABLE homestays (
    id               BIGSERIAL PRIMARY KEY,
    zone_id          BIGINT        NOT NULL REFERENCES zones(id) ON DELETE RESTRICT,
    host_id          BIGINT        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    name             VARCHAR(180)  NOT NULL,
    slug             VARCHAR(180)  NOT NULL UNIQUE,
    lat              DECIMAL(9,6)  NOT NULL,
    lng              DECIMAL(9,6)  NOT NULL,
    approval_status  VARCHAR(20)   NOT NULL DEFAULT 'PENDING'
                     CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    avg_rating       DECIMAL(3,2)  NOT NULL DEFAULT 0.00 CHECK (avg_rating BETWEEN 0.00 AND 5.00),
    review_count     INT           NOT NULL DEFAULT 0 CHECK (review_count >= 0)
);

CREATE TABLE room_types (
    id           BIGSERIAL PRIMARY KEY,
    homestay_id  BIGINT         NOT NULL REFERENCES homestays(id) ON DELETE CASCADE,
    name         VARCHAR(120)   NOT NULL,
    base_price   DECIMAL(12,2)  NOT NULL CHECK (base_price > 0),
    max_guests   INT            NOT NULL CHECK (max_guests > 0),
    amenities    TEXT           NULL
);

CREATE TABLE rooms (
    id            BIGSERIAL PRIMARY KEY,
    room_type_id  BIGINT       NOT NULL REFERENCES room_types(id) ON DELETE CASCADE,
    room_code     VARCHAR(30)  NOT NULL,
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMP    NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_rooms_type_code UNIQUE (room_type_id, room_code)
);

-- ============================================================================
-- 3. NHÓM 2 — GIÁ ĐỘNG, KHÓA LỊCH & TRẢI NGHIỆM BẢN ĐỊA (3 BẢNG)
-- ============================================================================
CREATE TABLE pricing_rules (
    id          BIGSERIAL PRIMARY KEY,
    zone_id     BIGINT        NULL REFERENCES zones(id) ON DELETE CASCADE,
    rule_name   VARCHAR(100)  NOT NULL,
    priority    INT           NOT NULL CHECK (priority BETWEEN 1 AND 5),
    start_date  DATE          NOT NULL,
    end_date    DATE          NOT NULL,
    multiplier  DECIMAL(4,2)  NOT NULL CHECK (multiplier >= 1.00),
    CONSTRAINT chk_pricing_rule_dates CHECK (end_date >= start_date)
);

CREATE TABLE room_locks (
    id          BIGSERIAL PRIMARY KEY,
    room_id     BIGINT        NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    locked_by   BIGINT        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    lock_date   DATE          NOT NULL,
    reason      VARCHAR(200)  NOT NULL,
    CONSTRAINT uq_room_locks_room_date UNIQUE (room_id, lock_date)
);

CREATE TABLE experiences (
    id            BIGSERIAL PRIMARY KEY,
    zone_id       BIGINT         NOT NULL REFERENCES zones(id) ON DELETE RESTRICT,
    name          VARCHAR(180)   NOT NULL,
    price         DECIMAL(12,2)  NOT NULL CHECK (price >= 0),
    partner_name  VARCHAR(150)   NOT NULL,
    margin_rate   DECIMAL(4,2)   NOT NULL CHECK (margin_rate >= 0.00 AND margin_rate <= 1.00),
    is_active     BOOLEAN        NOT NULL DEFAULT TRUE
);

-- ============================================================================
-- 4. NHÓM 4 (PHẦN THAM CHIẾU TRƯỚC BOOKINGS) — VOUCHERS & AFFILIATES
-- ============================================================================
CREATE TABLE vouchers (
    id              BIGSERIAL PRIMARY KEY,
    code            VARCHAR(40)    NOT NULL UNIQUE,
    discount_type   VARCHAR(20)    NOT NULL CHECK (discount_type IN ('FIXED', 'PERCENT')),
    discount_value  DECIMAL(12,2)  NOT NULL CHECK (discount_value > 0),
    min_order       DECIMAL(12,2)  NOT NULL DEFAULT 0.00 CHECK (min_order >= 0),
    usage_limit     INT            NOT NULL CHECK (usage_limit > 0),
    used_count      INT            NOT NULL DEFAULT 0 CHECK (used_count >= 0),
    valid_from      TIMESTAMP      NOT NULL,
    valid_to        TIMESTAMP      NOT NULL,
    CONSTRAINT chk_vouchers_dates CHECK (valid_to > valid_from),
    CONSTRAINT chk_vouchers_usage CHECK (used_count <= usage_limit)
);

CREATE TABLE affiliates (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT       NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    code         VARCHAR(40)  NOT NULL UNIQUE,
    channel      VARCHAR(50)  NOT NULL,
    click_count  INT          NOT NULL DEFAULT 0 CHECK (click_count >= 0)
);

-- ============================================================================
-- 5. NHÓM 3 — GIAO DỊCH ĐẶT PHÒNG, ESCROW & HỢP ĐỒNG (6 BẢNG)
-- ============================================================================
CREATE TABLE bookings (
    id                  BIGSERIAL PRIMARY KEY,
    booking_code        VARCHAR(30)     NOT NULL UNIQUE,
    user_id             BIGINT          NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    homestay_id         BIGINT          NOT NULL REFERENCES homestays(id) ON DELETE RESTRICT,
    room_id             BIGINT          NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
    voucher_id          BIGINT          NULL REFERENCES vouchers(id) ON DELETE SET NULL,
    affiliate_id        BIGINT          NULL REFERENCES affiliates(id) ON DELETE SET NULL,
    check_in            DATE            NOT NULL,
    check_out           DATE            NOT NULL,
    nights              INT             NOT NULL CHECK (nights > 0),
    guests              INT             NOT NULL CHECK (guests > 0),
    created_at          TIMESTAMP       NOT NULL DEFAULT NOW(),
    room_revenue        DECIMAL(12,2)   NOT NULL CHECK (room_revenue >= 0),
    experience_revenue  DECIMAL(12,2)   NOT NULL DEFAULT 0.00 CHECK (experience_revenue >= 0),
    voucher_discount    DECIMAL(12,2)   NOT NULL DEFAULT 0.00 CHECK (voucher_discount >= 0),
    total_amount        DECIMAL(12,2)   NOT NULL CHECK (total_amount >= 0),
    status              booking_status  NOT NULL DEFAULT 'PENDING_HOLD',
    hold_expires_at     TIMESTAMP       NOT NULL,
    checked_in_at       TIMESTAMP       NULL,
    checked_out_at      TIMESTAMP       NULL,
    checked_in_by       BIGINT          NULL REFERENCES users(id) ON DELETE SET NULL,
    cancelled_at        TIMESTAMP       NULL,
    refund_rate         DECIMAL(4,2)    NULL CHECK (refund_rate IS NULL OR (refund_rate >= 0.00 AND refund_rate <= 1.00)),
    refund_amount       DECIMAL(12,2)   NULL CHECK (refund_amount IS NULL OR refund_amount >= 0),
    is_demo             BOOLEAN         NOT NULL DEFAULT FALSE,
    CONSTRAINT chk_bookings_dates       CHECK (check_out > check_in),
    CONSTRAINT chk_bookings_nights      CHECK (nights = (check_out - check_in)),
    CONSTRAINT chk_bookings_checkout_ts CHECK (checked_out_at IS NULL OR checked_in_at IS NULL OR checked_out_at >= checked_in_at),
    -- Anti-double-booking cấp DB (PostgreSQL btree_gist)
    CONSTRAINT ex_bookings_no_room_overlap
        EXCLUDE USING gist (
            room_id WITH =,
            daterange(check_in, check_out, '[)') WITH &&
        )
        WHERE (status IN ('PENDING_HOLD', 'CONFIRMED', 'COMPLETED'))
);

CREATE TABLE booking_nights (
    id           BIGSERIAL PRIMARY KEY,
    booking_id   BIGINT         NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    room_id      BIGINT         NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
    stay_date    DATE           NOT NULL,
    base_price   DECIMAL(12,2)  NOT NULL CHECK (base_price > 0),
    factor       DECIMAL(4,2)   NOT NULL CHECK (factor >= 1.00),
    night_price  DECIMAL(12,2)  NOT NULL CHECK (night_price > 0),
    CONSTRAINT uq_booking_nights_booking_date UNIQUE (booking_id, stay_date)
);

CREATE TABLE booking_experiences (
    id                    BIGSERIAL PRIMARY KEY,
    booking_id            BIGINT         NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    experience_id         BIGINT         NOT NULL REFERENCES experiences(id) ON DELETE RESTRICT,
    quantity              INT            NOT NULL CHECK (quantity > 0),
    unit_price            DECIMAL(12,2)  NOT NULL CHECK (unit_price >= 0),
    subtotal              DECIMAL(12,2)  NOT NULL CHECK (subtotal >= 0),
    margin_rate_snapshot  DECIMAL(4,2)   NOT NULL CHECK (margin_rate_snapshot >= 0.00 AND margin_rate_snapshot <= 1.00),
    platform_margin       DECIMAL(12,2)  NOT NULL CHECK (platform_margin >= 0)
);

CREATE TABLE payments (
    id                 BIGSERIAL PRIMARY KEY,
    booking_id         BIGINT          NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
    tx_id              VARCHAR(100)    NOT NULL UNIQUE,
    amount             DECIMAL(12,2)   NOT NULL CHECK (amount > 0),
    payment_method     VARCHAR(30)     NOT NULL DEFAULT 'VIETQR_SANDBOX',
    status             payment_status  NOT NULL DEFAULT 'PENDING',
    hmac_verified      BOOLEAN         NOT NULL DEFAULT FALSE,
    webhook_timestamp  TIMESTAMP       NULL,
    paid_at            TIMESTAMP       NULL
);

CREATE TABLE payouts (
    id                   BIGSERIAL PRIMARY KEY,
    booking_id           BIGINT         NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE RESTRICT,
    host_id              BIGINT         NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    payout_type          payout_type    NOT NULL,
    base_room_amount     DECIMAL(12,2)  NOT NULL CHECK (base_room_amount >= 0),
    commission_rate      DECIMAL(4,2)   NOT NULL DEFAULT 0.15 CHECK (commission_rate >= 0.00 AND commission_rate <= 1.00),
    platform_commission  DECIMAL(12,2)  NOT NULL CHECK (platform_commission >= 0),
    host_amount          DECIMAL(12,2)  NOT NULL CHECK (host_amount >= 0),
    status               payout_status  NOT NULL DEFAULT 'PENDING',
    released_by          BIGINT         NULL REFERENCES users(id) ON DELETE SET NULL,
    released_at          TIMESTAMP      NULL
);

CREATE TABLE contracts (
    id                 BIGSERIAL PRIMARY KEY,
    booking_id         BIGINT        NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE RESTRICT,
    contract_code      VARCHAR(40)   NOT NULL UNIQUE,
    payload_hash       VARCHAR(64)   NOT NULL,
    digital_signature  TEXT          NOT NULL,
    qr_verify_token    VARCHAR(100)  NOT NULL UNIQUE,
    signed_at          TIMESTAMP     NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 6. NHÓM 4 (PHẦN CÒN LẠI) — NỘI DUNG, EMAIL, TRACKING & AN TOÀN (6 BẢNG)
-- ============================================================================
CREATE TABLE blog_posts (
    id          BIGSERIAL PRIMARY KEY,
    author_id   BIGINT        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    slug        VARCHAR(180)  NOT NULL UNIQUE,
    title       VARCHAR(255)  NOT NULL,
    meta_desc   VARCHAR(300)  NOT NULL,
    content     TEXT          NOT NULL,
    view_count  INT           NOT NULL DEFAULT 0 CHECK (view_count >= 0)
);

CREATE TABLE blog_post_homestays (
    blog_post_id  BIGINT NOT NULL REFERENCES blog_posts(id) ON DELETE CASCADE,
    homestay_id   BIGINT NOT NULL REFERENCES homestays(id)  ON DELETE CASCADE,
    PRIMARY KEY (blog_post_id, homestay_id)
);

CREATE TABLE reviews (
    id           BIGSERIAL PRIMARY KEY,
    booking_id   BIGINT     NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE RESTRICT,
    user_id      BIGINT     NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    homestay_id  BIGINT     NOT NULL REFERENCES homestays(id) ON DELETE RESTRICT,
    rating       SMALLINT   NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment      TEXT       NOT NULL,
    created_at   TIMESTAMP  NOT NULL DEFAULT NOW()
);

CREATE TABLE email_logs (
    id               BIGSERIAL PRIMARY KEY,
    booking_id       BIGINT        NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    recipient_email  VARCHAR(150)  NOT NULL,
    email_type       email_type    NOT NULL,
    status           VARCHAR(20)   NOT NULL DEFAULT 'SENT',
    sent_at          TIMESTAMP     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_email_logs_booking_type UNIQUE (booking_id, email_type)
);

CREATE TABLE tracking_events (
    id            BIGSERIAL PRIMARY KEY,
    session_id    VARCHAR(80)   NOT NULL,
    user_id       BIGINT        NULL REFERENCES users(id) ON DELETE SET NULL,
    booking_id    BIGINT        NULL REFERENCES bookings(id) ON DELETE SET NULL,
    event_name    VARCHAR(50)   NOT NULL,
    utm_source    VARCHAR(100)  NULL,
    utm_campaign  VARCHAR(100)  NULL,
    device_type   device_type   NOT NULL,
    event_time    TIMESTAMP     NOT NULL DEFAULT NOW(),
    is_demo       BOOLEAN       NOT NULL DEFAULT FALSE
);

CREATE TABLE security_logs (
    id               BIGSERIAL PRIMARY KEY,
    event_type       security_event_type  NOT NULL,
    user_id          BIGINT               NULL REFERENCES users(id) ON DELETE SET NULL,
    role_snapshot    VARCHAR(20)          NULL,
    ip_address       VARCHAR(45)          NOT NULL,
    target_resource  VARCHAR(255)         NOT NULL,
    detail           TEXT                 NOT NULL,
    created_at       TIMESTAMP            NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 7. INDEXES GỢI Ý CHO BI DASHBOARD (04 SQL VIEWS) & VẬN HÀNH REALTIME
-- ============================================================================
-- 7.1. BI Dashboard — Occupancy Rate & RevPAR (gom theo booking_nights.stay_date)
CREATE INDEX idx_booking_nights_stay_date ON booking_nights (stay_date, room_id);
CREATE INDEX idx_booking_nights_booking   ON booking_nights (booking_id);

-- 7.2. BI Dashboard — Doanh thu, Geo-cluster, Lead Time & Ownership Host
CREATE INDEX idx_bookings_bi_filter       ON bookings (is_demo, status, check_in) WHERE is_demo = FALSE;
CREATE INDEX idx_bookings_homestay_status ON bookings (homestay_id, status);
CREATE INDEX idx_bookings_user_created    ON bookings (user_id, created_at DESC);

-- 7.3. Cronjob 1 phút nhả phòng PENDING_HOLD hết hạn -> EXPIRED
CREATE INDEX idx_bookings_pending_expires ON bookings (hold_expires_at) WHERE status = 'PENDING_HOLD';

-- 7.4. BI Dashboard — Phễu chuyển đổi & Traffic Attribution (gom theo tracking_events.event_time)
CREATE INDEX idx_tracking_bi_funnel       ON tracking_events (event_time, event_name) WHERE is_demo = FALSE;
CREATE INDEX idx_tracking_utm             ON tracking_events (utm_source, utm_campaign) WHERE is_demo = FALSE;
CREATE INDEX idx_tracking_session         ON tracking_events (session_id);
CREATE INDEX idx_tracking_booking         ON tracking_events (booking_id) WHERE booking_id IS NOT NULL;

-- 7.5. BI Dashboard — Security Monitor
CREATE INDEX idx_security_logs_type_time  ON security_logs (event_type, created_at DESC);
CREATE INDEX idx_security_logs_ip_time    ON security_logs (ip_address, created_at DESC);

-- 7.6. Đối soát Escrow, thanh toán & gợi ý Blog
CREATE INDEX idx_payouts_host_status      ON payouts (host_id, status);
CREATE INDEX idx_payments_booking_status  ON payments (booking_id, status);
CREATE INDEX idx_homestays_zone_status    ON homestays (zone_id, approval_status);
CREATE INDEX idx_pricing_rules_lookup     ON pricing_rules (zone_id, start_date, end_date, priority);
CREATE INDEX idx_reviews_homestay_time    ON reviews (homestay_id, created_at DESC);
