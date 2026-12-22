-- V6: Chuẩn hóa + chống trùng SĐT trên users & bổ sung UTM nguồn chiến dịch cho bookings.
UPDATE users SET phone = regexp_replace(phone, '[\s.\-()]', '', 'g');
UPDATE users SET phone = '0' || substr(phone, 4) WHERE phone LIKE '+84%';
UPDATE users SET phone = '0' || substr(phone, 3) WHERE phone LIKE '84%';

DO $$
DECLARE r RECORD; candidate TEXT; n BIGINT;
BEGIN
    FOR r IN SELECT id FROM (SELECT id, row_number() OVER (PARTITION BY phone ORDER BY id) AS rn FROM users) t WHERE rn > 1 ORDER BY id LOOP
        n := r.id;
        LOOP
            candidate := '09' || lpad((n % 100000000)::text, 8, '0');
            EXIT WHEN NOT EXISTS (SELECT 1 FROM users WHERE phone = candidate);
            n := n + 1;
        END LOOP;
        UPDATE users SET phone = candidate WHERE id = r.id;
    END LOOP;
END $$;

CREATE UNIQUE INDEX uq_users_phone ON users (phone);
ALTER TABLE bookings ADD COLUMN utm_source VARCHAR(100) NULL, ADD COLUMN utm_medium VARCHAR(100) NULL, ADD COLUMN utm_campaign VARCHAR(150) NULL;
