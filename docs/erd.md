# Entity Relationship Diagram (ERD) & Từ điển Dữ liệu — AnGiangStay (23 bảng · PostgreSQL 16)

![ERD AnGiangStay](./diagrams/erd-diagram.png)

## 1. Tài nguyên thiết kế & Script thực thi

- **Ảnh ERD (23 bảng, Crow's Foot):** [`diagrams/erd-diagram.png`](./diagrams/erd-diagram.png)
- **File Draw.io chỉnh sửa:** [`diagrams/erd-diagram.drawio`](./diagrams/erd-diagram.drawio)
- **Mã nguồn DBML (`dbdiagram.io`):** [`diagrams/erd-diagram.dbml`](./diagrams/erd-diagram.dbml)
- **Script SQL PostgreSQL 16 (Flyway):** [`backend/src/main/resources/db/migration/V2__init_schema.sql`](../backend/src/main/resources/db/migration/V2__init_schema.sql) *(chạy sau [`V1__enable_extensions.sql`](../backend/src/main/resources/db/migration/V1__enable_extensions.sql))*

---

## 2. Từ điển Dữ liệu chi tiết 23 bảng (Data Dictionary)

### Nhóm 1 — Tài khoản, Phân khu & Danh mục Lưu trú (6 bảng)

#### 2.1. `users`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính người dùng |
| `email` | `VARCHAR(150)` | UK | NOT NULL | `UNIQUE` | Email đăng nhập |
| `password_hash` | `VARCHAR(255)` | — | NOT NULL | — | Mật khẩu mã hóa Bcrypt |
| `full_name` | `VARCHAR(150)` | — | NOT NULL | — | Họ và tên |
| `phone` | `VARCHAR(20)` | — | NOT NULL | — | Số điện thoại liên hệ |
| `role` | `user_role` | — | NOT NULL | `ENUM(CUSTOMER, HOST, ADMIN)` DEFAULT `'CUSTOMER'` | Vai trò RBAC (03 Role) |
| `token_version` | `INT` | — | NOT NULL | `DEFAULT 1`, `CHECK (>= 1)` | Thu hồi JWT cũ khi đổi mật khẩu/khóa |
| `is_locked` | `BOOLEAN` | — | NOT NULL | `DEFAULT FALSE` | Cờ khóa tài khoản |
| `failed_login_count` | `INT` | — | NOT NULL | `DEFAULT 0`, `CHECK (>= 0)` | Số lần đăng nhập sai liên tiếp |
| `locked_until` | `TIMESTAMP` | — | NULL | — | Thời điểm hết khóa tạm (Brute-force) |
| `created_at` | `TIMESTAMP` | — | NOT NULL | `DEFAULT NOW()` | Thời điểm tạo tài khoản |

#### 2.2. `zones` *(04 phân khu)*
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính phân khu |
| `code` | `zone_code` | UK | NOT NULL | `ENUM(CHAU_DOC, TINH_BIEN, TRI_TON, LONG_XUYEN)` | Mã phân khu duy nhất |
| `name` | `VARCHAR(100)` | — | NOT NULL | — | Tên phân khu du lịch |
| `center_lat` | `DECIMAL(9,6)` | — | NOT NULL | — | Vĩ độ tâm phân khu |
| `center_lng` | `DECIMAL(9,6)` | — | NOT NULL | — | Kinh độ tâm phân khu |

#### 2.3. `attractions` *(12 điểm tham quan GPS)*
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính điểm tham quan |
| `zone_id` | `BIGINT` | FK | NOT NULL | `REFERENCES zones(id) ON DELETE RESTRICT` | Thuộc phân khu nào |
| `name` | `VARCHAR(150)` | — | NOT NULL | — | Tên điểm tham quan |
| `category` | `VARCHAR(50)` | — | NOT NULL | — | Phân loại (Tâm linh, Sinh thái, Văn hóa…) |
| `lat` | `DECIMAL(9,6)` | — | NOT NULL | — | Vĩ độ GPS (tính Haversine) |
| `lng` | `DECIMAL(9,6)` | — | NOT NULL | — | Kinh độ GPS (tính Haversine) |

#### 2.4. `homestays` *(15 cơ sở)*
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính Homestay |
| `zone_id` | `BIGINT` | FK | NOT NULL | `REFERENCES zones(id) ON DELETE RESTRICT` | Phân khu |
| `host_id` | `BIGINT` | FK | NOT NULL | `REFERENCES users(id) ON DELETE RESTRICT` | Chủ sở hữu (`HOST`) |
| `name` | `VARCHAR(180)` | — | NOT NULL | — | Tên Homestay |
| `slug` | `VARCHAR(180)` | UK | NOT NULL | `UNIQUE` | Đường dẫn SEO thân thiện |
| `lat` | `DECIMAL(9,6)` | — | NOT NULL | — | Vĩ độ GPS |
| `lng` | `DECIMAL(9,6)` | — | NOT NULL | — | Kinh độ GPS |
| `approval_status` | `VARCHAR(20)` | — | NOT NULL | `DEFAULT 'PENDING'`, `CHECK IN (PENDING, APPROVED, REJECTED)` | Trạng thái duyệt của Admin |
| `avg_rating` | `DECIMAL(3,2)` | — | NOT NULL | `DEFAULT 0.00`, `CHECK (0.00..5.00)` | Điểm đánh giá trung bình |
| `review_count` | `INT` | — | NOT NULL | `DEFAULT 0`, `CHECK (>= 0)` | Tổng số lượt đánh giá |

#### 2.5. `room_types`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính hạng phòng |
| `homestay_id` | `BIGINT` | FK | NOT NULL | `REFERENCES homestays(id) ON DELETE CASCADE` | Thuộc Homestay |
| `name` | `VARCHAR(120)` | — | NOT NULL | — | Tên hạng phòng |
| `base_price` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (> 0)` | Giá gốc 1 đêm (VNĐ) |
| `max_guests` | `INT` | — | NOT NULL | `CHECK (> 0)` | Sức chứa tối đa |
| `amenities` | `TEXT` | — | NULL | — | Mô tả tiện nghi |

#### 2.6. `rooms` *(40 phòng vật lý)*
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính phòng vật lý |
| `room_type_id` | `BIGINT` | FK | NOT NULL | `REFERENCES room_types(id) ON DELETE CASCADE` | Thuộc hạng phòng |
| `room_code` | `VARCHAR(30)` | UK (kép) | NOT NULL | `UNIQUE (room_type_id, room_code)` | Mã phòng (VD: `P101`) |
| `is_active` | `BOOLEAN` | — | NOT NULL | `DEFAULT TRUE` | Cờ phòng đang khai thác |
| `created_at` | `TIMESTAMP` | — | NOT NULL | `DEFAULT NOW()` | Thời điểm tạo |

---

### Nhóm 2 — Giá động, Khóa lịch & Trải nghiệm Bản địa (3 bảng)

#### 2.7. `pricing_rules` *(Quy tắc giá động mục 3.3)*
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính quy tắc |
| `zone_id` | `BIGINT` | FK | NULL | `REFERENCES zones(id) ON DELETE CASCADE` | `NULL` = toàn tỉnh; khác `NULL` = phân khu riêng |
| `rule_name` | `VARCHAR(100)` | — | NOT NULL | — | Tên quy tắc (Vía Bà, Tết, Lễ 30/04–01/05, Cuối tuần…) |
| `priority` | `INT` | — | NOT NULL | `CHECK (1..5)` | Thứ tự ưu tiên (lấy MAX, không nhân dồn) |
| `start_date` | `DATE` | — | NOT NULL | — | Ngày bắt đầu hiệu lực |
| `end_date` | `DATE` | — | NOT NULL | `CHECK (end_date >= start_date)` | Ngày kết thúc hiệu lực |
| `multiplier` | `DECIMAL(4,2)` | — | NOT NULL | `CHECK (>= 1.00)` | Hệ số giá (`1.00`, `1.20`, `1.25`, `1.30`, `1.35`, `1.40`) |

#### 2.8. `room_locks`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính bản ghi khóa lịch |
| `room_id` | `BIGINT` | FK, UK (kép) | NOT NULL | `REFERENCES rooms(id) ON DELETE CASCADE` | Phòng bị khóa |
| `locked_by` | `BIGINT` | FK | NOT NULL | `REFERENCES users(id) ON DELETE RESTRICT` | Host thực hiện khóa |
| `lock_date` | `DATE` | UK (kép) | NOT NULL | `UNIQUE (room_id, lock_date)` | Ngày bị khóa |
| `reason` | `VARCHAR(200)` | — | NOT NULL | — | Lý do (khách ngoài, bảo trì…) |

#### 2.9. `experiences` *(15 trải nghiệm bản địa)*
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính trải nghiệm |
| `zone_id` | `BIGINT` | FK | NOT NULL | `REFERENCES zones(id) ON DELETE RESTRICT` | Phân khu tổ chức |
| `name` | `VARCHAR(180)` | — | NOT NULL | — | Tên tour / trải nghiệm |
| `price` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (>= 0)` | Đơn giá (VNĐ) |
| `partner_name` | `VARCHAR(150)` | — | NOT NULL | — | Đối tác bản địa cung cấp |
| `margin_rate` | `DECIMAL(4,2)` | — | NOT NULL | `CHECK (0.00..1.00)` | Tỷ lệ biên lợi nhuận sàn |
| `is_active` | `BOOLEAN` | — | NOT NULL | `DEFAULT TRUE` | Đang mở bán |

---

### Nhóm 3 — Giao dịch Đặt phòng, Escrow & Hợp đồng (6 bảng)

#### 2.10. `bookings`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính đơn đặt phòng |
| `booking_code` | `VARCHAR(30)` | UK | NOT NULL | `UNIQUE` | Mã đơn hiển thị |
| `user_id` | `BIGINT` | FK | NOT NULL | `REFERENCES users(id)` | Khách hàng đặt phòng |
| `homestay_id` | `BIGINT` | FK | NOT NULL | `REFERENCES homestays(id)` | Cột dư có chủ đích phục vụ kiểm tra Ownership theo Host |
| `room_id` | `BIGINT` | FK | NOT NULL | `REFERENCES rooms(id)`, `EXCLUDE USING gist` | Phòng vật lý được đặt |
| `voucher_id` | `BIGINT` | FK | NULL | `REFERENCES vouchers(id) ON DELETE SET NULL` | Mã Voucher áp dụng (nếu có) |
| `affiliate_id` | `BIGINT` | FK | NULL | `REFERENCES affiliates(id) ON DELETE SET NULL` | Link Affiliate giới thiệu (nếu có) |
| `check_in` | `DATE` | — | NOT NULL | — | Ngày nhận phòng |
| `check_out` | `DATE` | — | NOT NULL | `CHECK (check_out > check_in)` | Ngày trả phòng |
| `nights` | `INT` | — | NOT NULL | `CHECK (nights > 0 AND nights = check_out - check_in)` | Số đêm lưu trú |
| `guests` | `INT` | — | NOT NULL | `CHECK (> 0)` | Số lượng khách |
| `created_at` | `TIMESTAMP` | — | NOT NULL | `DEFAULT NOW()` | Thời điểm tạo đơn (tính Lead Time = `check_in − created_at::date`) |
| `room_revenue` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (>= 0)` | Tổng tiền phòng gốc (trước Voucher) |
| `experience_revenue` | `DECIMAL(12,2)` | — | NOT NULL | `DEFAULT 0.00`, `CHECK (>= 0)` | Tổng tiền trải nghiệm kèm |
| `voucher_discount` | `DECIMAL(12,2)` | — | NOT NULL | `DEFAULT 0.00`, `CHECK (>= 0)` | Số tiền giảm từ Voucher (sàn chịu) |
| `total_amount` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (>= 0)` | Tổng thực thu từ khách |
| `status` | `booking_status` | — | NOT NULL | `ENUM(PENDING_HOLD, CONFIRMED, COMPLETED, CANCELLED, EXPIRED)` | Trạng thái vòng đời đơn |
| `hold_expires_at` | `TIMESTAMP` | — | NOT NULL | — | Hạn giữ chỗ 15 phút |
| `checked_in_at` | `TIMESTAMP` | — | NULL | — | Thời điểm check-in thực tế |
| `checked_out_at` | `TIMESTAMP` | — | NULL | `CHECK (>= checked_in_at)` | Thời điểm check-out thực tế |
| `checked_in_by` | `BIGINT` | FK | NULL | `REFERENCES users(id) ON DELETE SET NULL` | Truy vết Host xác nhận check-in |
| `cancelled_at` | `TIMESTAMP` | — | NULL | — | Thời điểm hủy (tính mốc 72h / 24h) |
| `refund_rate` | `DECIMAL(4,2)` | — | NULL | `CHECK (0.00..1.00)` | Tỷ lệ hoàn tiền (`0.80` / `0.50` / `0.00`) |
| `refund_amount` | `DECIMAL(12,2)` | — | NULL | `CHECK (>= 0)` | Số tiền hoàn cho khách |
| `is_demo` | `BOOLEAN` | — | NOT NULL | `DEFAULT FALSE` | Đơn demo bị loại khỏi mọi SQL View BI |

#### 2.11. `booking_nights` *(Price Snapshot từng đêm)*
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính |
| `booking_id` | `BIGINT` | FK, UK (kép) | NOT NULL | `REFERENCES bookings(id) ON DELETE CASCADE` | Đơn đặt phòng |
| `room_id` | `BIGINT` | FK | NOT NULL | `REFERENCES rooms(id)` | Phòng lưu trú |
| `stay_date` | `DATE` | UK (kép) | NOT NULL | `UNIQUE (booking_id, stay_date)` | Đêm lưu trú (trục Occupancy/RevPAR BI) |
| `base_price` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (> 0)` | Giá gốc snapshot tại lúc đặt |
| `factor` | `DECIMAL(4,2)` | — | NOT NULL | `CHECK (>= 1.00)` | Hệ số giá áp dụng đêm đó |
| `night_price` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (> 0)` | Giá thực tế đêm đó (`base_price × factor`) |

#### 2.12. `booking_experiences`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính |
| `booking_id` | `BIGINT` | FK | NOT NULL | `REFERENCES bookings(id) ON DELETE CASCADE` | Đơn đặt phòng |
| `experience_id` | `BIGINT` | FK | NOT NULL | `REFERENCES experiences(id)` | Trải nghiệm bản địa |
| `quantity` | `INT` | — | NOT NULL | `CHECK (> 0)` | Số suất / vé |
| `unit_price` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (>= 0)` | Đơn giá snapshot |
| `subtotal` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (>= 0)` | Thành tiền (`quantity × unit_price`) |
| `margin_rate_snapshot` | `DECIMAL(4,2)` | — | NOT NULL | `CHECK (0.00..1.00)` | Biên lợi nhuận sàn snapshot lúc đặt |
| `platform_margin` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (>= 0)` | Doanh thu sàn từ trải nghiệm (`subtotal × margin_rate_snapshot`) |

#### 2.13. `payments`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính giao dịch |
| `booking_id` | `BIGINT` | FK | NOT NULL | `REFERENCES bookings(id)` | Đơn liên quan (`1 — 0..N`) |
| `tx_id` | `VARCHAR(100)` | UK | NOT NULL | `UNIQUE` | Mã giao dịch cổng thanh toán (Idempotency) |
| `amount` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (> 0)` | Số tiền thanh toán |
| `payment_method` | `VARCHAR(30)` | — | NOT NULL | `DEFAULT 'VIETQR_SANDBOX'` | Phương thức thanh toán |
| `status` | `payment_status` | — | NOT NULL | `ENUM(PENDING, PAID, FAILED, REFUNDED)` | Trạng thái thanh toán |
| `hmac_verified` | `BOOLEAN` | — | NOT NULL | `DEFAULT FALSE` | Kết quả xác thực chữ ký HMAC-SHA256 |
| `webhook_timestamp` | `TIMESTAMP` | — | NULL | — | Dấu thời gian Webhook chống replay |
| `paid_at` | `TIMESTAMP` | — | NULL | — | Thời điểm ghi nhận thanh toán thành công |

#### 2.14. `payouts` *(Đối soát Escrow 85/15)*
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính đối soát |
| `booking_id` | `BIGINT` | FK, UK | NOT NULL | `UNIQUE`, `REFERENCES bookings(id)` | Tối đa 01 payout cho mỗi đơn |
| `host_id` | `BIGINT` | FK | NOT NULL | `REFERENCES users(id)` | Chủ Homestay thụ hưởng |
| `payout_type` | `payout_type` | — | NOT NULL | `ENUM(COMPLETED_STAY, CANCELLATION_RETAINED)` | Luồng phát sinh đối soát |
| `base_room_amount` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (>= 0)` | Giá trị tiền phòng làm căn cứ chia 85/15 |
| `commission_rate` | `DECIMAL(4,2)` | — | NOT NULL | `DEFAULT 0.15`, `CHECK (0.00..1.00)` | Tỷ lệ hoa hồng sàn (15%) |
| `platform_commission` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (>= 0)` | Hoa hồng sàn nhận (15%) |
| `host_amount` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (>= 0)` | Khoản giải ngân cho Host (85%) |
| `status` | `payout_status` | — | NOT NULL | `ENUM(PENDING, PAID)` DEFAULT `'PENDING'` | Trạng thái giải ngân |
| `released_by` | `BIGINT` | FK | NULL | `REFERENCES users(id) ON DELETE SET NULL` | Admin xác nhận giải ngân |
| `released_at` | `TIMESTAMP` | — | NULL | — | Thời điểm xác nhận giải ngân |

#### 2.15. `contracts`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính hợp đồng |
| `booking_id` | `BIGINT` | FK, UK | NOT NULL | `UNIQUE`, `REFERENCES bookings(id)` | Mỗi đơn xác nhận có 01 hợp đồng |
| `contract_code` | `VARCHAR(40)` | UK | NOT NULL | `UNIQUE` | Mã hợp đồng điện tử |
| `payload_hash` | `VARCHAR(64)` | — | NOT NULL | — | Chuỗi băm SHA-256 nội dung hợp đồng |
| `digital_signature` | `TEXT` | — | NOT NULL | — | Chữ ký số RSA |
| `qr_verify_token` | `VARCHAR(100)` | UK | NOT NULL | `UNIQUE` | Token nhúng trong QR xác thực toàn vẹn |
| `signed_at` | `TIMESTAMP` | — | NOT NULL | `DEFAULT NOW()` | Thời điểm ký số hợp đồng |

---

### Nhóm 4 — Marketing, Nội dung, Tracking & An toàn (8 bảng)

#### 2.16. `vouchers`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính Voucher |
| `code` | `VARCHAR(40)` | UK | NOT NULL | `UNIQUE` | Mã khuyến mãi (VD: `COMBOVUI50`) |
| `discount_type` | `VARCHAR(20)` | — | NOT NULL | `CHECK IN (FIXED, PERCENT)` | Loại giảm giá |
| `discount_value` | `DECIMAL(12,2)` | — | NOT NULL | `CHECK (> 0)` | Mức giảm (tương ứng `discountAmount` ở Class Diagram) |
| `min_order` | `DECIMAL(12,2)` | — | NOT NULL | `DEFAULT 0.00`, `CHECK (>= 0)` | Giá trị đơn tối thiểu áp dụng |
| `usage_limit` | `INT` | — | NOT NULL | `CHECK (> 0)` | Tổng lượt sử dụng tối đa |
| `used_count` | `INT` | — | NOT NULL | `DEFAULT 0`, `CHECK (0..usage_limit)` | Số lượt đã sử dụng |
| `valid_from` | `TIMESTAMP` | — | NOT NULL | — | Thời điểm bắt đầu hiệu lực |
| `valid_to` | `TIMESTAMP` | — | NOT NULL | `CHECK (valid_to > valid_from)` | Thời điểm hết hiệu lực |

#### 2.17. `affiliates`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính link Affiliate |
| `user_id` | `BIGINT` | FK | NOT NULL | `REFERENCES users(id)` | Chủ sở hữu mã giới thiệu |
| `code` | `VARCHAR(40)` | UK | NOT NULL | `UNIQUE` | Mã ref duy nhất |
| `channel` | `VARCHAR(50)` | — | NOT NULL | — | Kênh phân phối (Facebook, TikTok, Blog…) |
| `click_count` | `INT` | — | NOT NULL | `DEFAULT 0`, `CHECK (>= 0)` | Tổng số lượt nhấn link |

#### 2.18. `blog_posts`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính bài viết |
| `author_id` | `BIGINT` | FK | NOT NULL | `REFERENCES users(id)` | Tác giả (Admin) |
| `slug` | `VARCHAR(180)` | UK | NOT NULL | `UNIQUE` | Slug SEO |
| `title` | `VARCHAR(255)` | — | NOT NULL | — | Tiêu đề bài viết |
| `meta_desc` | `VARCHAR(300)` | — | NOT NULL | — | Thẻ meta description SEO |
| `content` | `TEXT` | — | NOT NULL | — | Nội dung HTML (đã sanitize XSS) |
| `view_count` | `INT` | — | NOT NULL | `DEFAULT 0`, `CHECK (>= 0)` | Số lượt xem bài |

#### 2.19. `blog_post_homestays` *(Bảng trung gian N:N)*
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `blog_post_id` | `BIGINT` | PK, FK | NOT NULL | `REFERENCES blog_posts(id) ON DELETE CASCADE` | Bài viết Blog SEO |
| `homestay_id` | `BIGINT` | PK, FK | NOT NULL | `REFERENCES homestays(id) ON DELETE CASCADE` | Homestay được gắn thẻ gợi ý |

#### 2.20. `reviews`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính đánh giá |
| `booking_id` | `BIGINT` | FK, UK | NOT NULL | `UNIQUE`, `REFERENCES bookings(id)` | 1 lần/đơn `COMPLETED` |
| `user_id` | `BIGINT` | FK | NOT NULL | `REFERENCES users(id)` | Khách hàng viết đánh giá |
| `homestay_id` | `BIGINT` | FK | NOT NULL | `REFERENCES homestays(id)` | Homestay được đánh giá |
| `rating` | `SMALLINT` | — | NOT NULL | `CHECK (1..5)` | Điểm đánh giá 1–5 sao |
| `comment` | `TEXT` | — | NOT NULL | — | Nội dung bình luận (sanitize XSS) |
| `created_at` | `TIMESTAMP` | — | NOT NULL | `DEFAULT NOW()` | Thời điểm đánh giá |

#### 2.21. `email_logs`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính log Email |
| `booking_id` | `BIGINT` | FK, UK (kép) | NOT NULL | `REFERENCES bookings(id) ON DELETE CASCADE` | Đơn hàng liên quan |
| `recipient_email` | `VARCHAR(150)` | — | NOT NULL | — | Địa chỉ Email nhận |
| `email_type` | `email_type` | UK (kép) | NOT NULL | `ENUM(E_CONTRACT, CHECKIN_GUIDE, TOUR_UPSELL, REVIEW_REQUEST)`, `UNIQUE (booking_id, email_type)` | Loại Email (chống gửi trùng/đơn) |
| `status` | `VARCHAR(20)` | — | NOT NULL | `DEFAULT 'SENT'` | Trạng thái gửi (`SENT` / `FAILED`) |
| `sent_at` | `TIMESTAMP` | — | NOT NULL | `DEFAULT NOW()` | Thời điểm gửi |

#### 2.22. `tracking_events`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính sự kiện |
| `session_id` | `VARCHAR(80)` | — | NOT NULL | — | Mã phiên truy cập |
| `user_id` | `BIGINT` | FK | NULL | `REFERENCES users(id) ON DELETE SET NULL` | Người dùng (nếu đã đăng nhập) |
| `booking_id` | `BIGINT` | FK | NULL | `REFERENCES bookings(id) ON DELETE SET NULL` | Đơn hàng gắn phễu (nếu có) |
| `event_name` | `VARCHAR(50)` | — | NOT NULL | — | Tên bước trong 5 bước phễu |
| `utm_source` | `VARCHAR(100)` | — | NULL | — | Nguồn truy cập (last-touch) |
| `utm_campaign` | `VARCHAR(100)` | — | NULL | — | Chiến dịch tiếp thị |
| `device_type` | `device_type` | — | NOT NULL | `ENUM(DESKTOP, MOBILE, TABLET)` | Thiết bị truy cập |
| `event_time` | `TIMESTAMP` | — | NOT NULL | `DEFAULT NOW()` | Thời điểm sự kiện (trục Phễu BI) |
| `is_demo` | `BOOLEAN` | — | NOT NULL | `DEFAULT FALSE` | Loại khỏi mọi SQL View BI nếu `TRUE` |

#### 2.23. `security_logs`
| Cột | Kiểu dữ liệu | PK/FK/UK | Null | Ràng buộc / Mặc định | Mô tả |
|---|---|---|---|---|---|
| `id` | `BIGSERIAL` | PK | NOT NULL | — | Khóa chính nhật ký an toàn |
| `event_type` | `security_event_type` | — | NOT NULL | `ENUM(BRUTE_FORCE, WEBHOOK_SIGNATURE_ERROR, BOOKING_SPAM, ABNORMAL_CANCELLATION, UNAUTHORIZED_ACCESS)` | Phân loại sự cố an toàn |
| `user_id` | `BIGINT` | FK | NULL | `REFERENCES users(id) ON DELETE SET NULL` | Người dùng liên quan (nếu có) |
| `role_snapshot` | `VARCHAR(20)` | — | NULL | — | Bản chụp Role tại thời điểm xảy ra sự cố |
| `ip_address` | `VARCHAR(45)` | — | NOT NULL | — | Địa chỉ IPv4/IPv6 |
| `target_resource` | `VARCHAR(255)` | — | NOT NULL | — | Endpoint / tài nguyên mục tiêu |
| `detail` | `TEXT` | — | NOT NULL | — | Chi tiết kỹ thuật sự cố |
| `created_at` | `TIMESTAMP` | — | NOT NULL | `DEFAULT NOW()` | Thời điểm ghi nhận |

---

## 3. Bảng thay đổi so với ERD cũ (22 bảng → 23 bảng)

| Hạng mục | ERD cũ (22 bảng) | ERD mới (23 bảng) | Lý do |
|---|---|---|---|
| **Số lượng Homestay** | `homestays (08 cơ sở)` | `homestays (15 cơ sở)` | Khớp Tài liệu đề tài (15 Homestay, 40 phòng, 15 tour, 12 GPS). |
| **Bảng trung gian Blog–Homestay** | `blog_posts.homestay_id` (1-nhiều) | Thêm **`blog_post_homestays`** (PK kép `blog_post_id, homestay_id`), bỏ `homestay_id` khỏi `blog_posts` | Hỗ trợ quan hệ N:N gắn nhiều Homestay gợi ý cho 1 bài Blog SEO. |
| **`email_logs.email_type`** | `BOOKING_CONFIRM, CHECKIN_GUIDE, TOUR_UPSELL` | **`E_CONTRACT, CHECKIN_GUIDE, TOUR_UPSELL, REVIEW_REQUEST`** | Đồng bộ tên `E_CONTRACT` theo bảng 2.3.8 & chốt thêm `REVIEW_REQUEST` (Giai đoạn 5). |
| **`affiliates`** | Có cột `commission_rate` | **Bỏ `commission_rate`** | Đề không có luồng chi trả hoa hồng Affiliate. |
| **Cột mới đồng bộ Class Diagram & nghiệp vụ** | Thiếu một số cột audit/snapshot | Thêm `users.locked_until`, `homestays.review_count`, `bookings.(created_at, cancelled_at, checked_in_by)`, `booking_experiences.(margin_rate_snapshot, platform_margin)`, `payments.(payment_method, webhook_timestamp)`, `payouts.(released_by, released_at, UK booking_id)`, `vouchers.(used_count, TIMESTAMP)`, `tracking_events.utm_campaign` | Đủ dữ liệu cho Lead Time, mốc hoàn 72h/24h, biên lợi nhuận sàn, chống replay Webhook, truy vết check-in & giải ngân. |
| **ENUM đầy đủ** | Viết tắt trên `security_logs` | Ghi đầy đủ 100% giá trị ENUM không viết tắt | Tránh mơ hồ khi viết Flyway SQL & Java Enum. |
| **Ký hiệu quan hệ & bội số** | Lẫn lộn `1:N`, `1:0..N`; `bookings 1:1..N payments` | Thống nhất **Crow's Foot** (`1`, `0..1`, `1..N`, `0..N`); sửa thành **`bookings 1 — 0..N payments`** và **`bookings 1 — 0..1 payouts`** | Đơn `PENDING_HOLD`/`EXPIRED` chưa có payment; mỗi đơn tối đa 01 payout. |
| **Chân sơ đồ & ràng buộc `btree_gist`** | `WHERE status IN (PENDING_HOLD, CONFIRMED)` | Bổ sung `COMPLETED` vào `WHERE`, thêm `payments.tx_id UNIQUE`, `payouts.booking_id UNIQUE` | Khớp chính xác Mục 6 Tài liệu đề tài & chuẩn chống double-booking. |
| **Bố cục dây nối & màu sắc** | Dây dài bọc đáy Nhóm 4, màu đậm | Bảng màu **basic** (Blue/Green/Amber/Slate), đặt `users` ngay trên `security_logs`/`tracking_events`/`affiliates`, dời dây tránh đè tiêu đề Khung 2 | Dễ đọc, không rối dây chéo, không chồng chữ. |

---

## 4. Danh sách các chi tiết tự quyết ngoài yêu cầu (để nhóm kiểm duyệt)

1. **`UNIQUE (booking_id, email_type)` trên `email_logs`:** Bổ sung ràng buộc duy nhất kép cấp DB nhằm hiện thực hóa quy tắc *"kiểm tra EmailLog chống gửi trùng cùng loại Email cho 01 đơn"* của `EmailSchedulerService` ngay cả khi Cronjob chạy đồng thời.
2. **`UNIQUE (room_type_id, room_code)` trên `rooms`:** Bổ sung để tránh tạo trùng mã phòng trong cùng một hạng phòng.
3. **Chính sách `ON DELETE` trên các khóa ngoại (FK):**
   - Dùng `ON DELETE RESTRICT` cho các bảng giao dịch tài chính/danh mục lõi (`bookings`, `payments`, `payouts`, `contracts`, `reviews`, `homestays`, `zones`) để bảo toàn lịch sử kế toán.
   - Dùng `ON DELETE CASCADE` cho bảng con phụ thuộc vòng đời (`room_types`, `rooms`, `room_locks`, `booking_nights`, `booking_experiences`, `blog_post_homestays`, `email_logs`).
   - Dùng `ON DELETE SET NULL` cho các FK tùy chọn/truy vết (`bookings.voucher_id`, `bookings.affiliate_id`, `bookings.checked_in_by`, `payouts.released_by`, `tracking_events.user_id/booking_id`, `security_logs.user_id`).
4. **Kiểu dữ liệu `CREATE TYPE ... AS ENUM` cho `zone_code` và `device_type`:** Ngoài 07 enum của Class Diagram, thêm `zone_code` (`CHAU_DOC, TINH_BIEN, TRI_TON, LONG_XUYEN`) và `device_type` (`DESKTOP, MOBILE, TABLET`) khớp sẵn `ZoneCode.java` và `DeviceType.java` trong repo.
5. **Các `CHECK` constraint bảo vệ toàn vẹn:** `nights = (check_out - check_in)`, `check_out > check_in`, `used_count <= usage_limit`, `valid_to > valid_from`, `priority BETWEEN 1 AND 5`, `multiplier >= 1.00`, `rating BETWEEN 1 AND 5`, `avg_rating BETWEEN 0.00 AND 5.00`, `approval_status IN ('PENDING','APPROVED','REJECTED')`, `discount_type IN ('FIXED','PERCENT')`.
6. **15 Index gợi ý ở cuối `V2__init_schema.sql`:** Bao gồm partial index `WHERE is_demo = FALSE` cho 04 SQL Views BI Dashboard và partial index `WHERE status = 'PENDING_HOLD'` cho Cronjob 1 phút nhả giữ chỗ hết hạn.
7. **Tách cột trên ảnh ERD:** Trên ảnh PNG đã tách các dòng quan trọng nhất (`full_name`/`phone`, `platform_commission`/`host_amount`, `title`/`meta_desc`, `utm_source`/`utm_campaign`/`device_type`); vài cặp ngắn trên bảng `bookings` (`check_in / check_out`, `voucher_discount / total_amount`, `checked_in_at / checked_out_at`) vẫn giữ gọn trên ảnh để không tràn khổ giấy và đã **tách đầy đủ 100% từng cột riêng lẻ** trong DBML, SQL và Từ điển dữ liệu ở trên.
