# Data Seeding, Business Rules & Data Quality Validation (SV3)

Thư mục chứa **bộ luật tài chính chuẩn (Đợt 1)** và **pipeline sinh – kiểm định dữ liệu 23 bảng (Đợt 2)** cho nền tảng **AnGiangStay** trên **PostgreSQL 16** (02 quý `01/01/2026 – 30/06/2026`, 181 ngày + 20 đơn Demo tháng `12/2026`).

---

## 1. Cấu trúc tệp tin

```text
data-seed/
├── README.md                 # Tài liệu hướng dẫn chạy & kết quả kiểm định
├── business_rules.py         # (Đợt 1) Máy tính giá động, Voucher, hoàn hủy/No-show & Escrow 85/15
├── golden_test_cases.json    # (Đợt 1) 17 tình huống vàng + biên No-show/Voucher (cho SV1 test Java)
├── test_business_rules.py    # (Đợt 1) Unit test tự động đối chiếu golden_test_cases.json
├── seed_data.py              # (Đợt 2) Sinh trọn bộ 23 bảng SQL PostgreSQL 16 (gọi business_rules.py)
├── validate_data.py          # (Đợt 2) Kiểm định tự động 5 lớp (22 tiêu chí) trên PostgreSQL 16
└── output/                   # (gitignored) Sinh tự động: seed_data.sql (~8.9 MB) & seed_summary.json
```

> **SQL Views BI:** Kế thừa trên [`V3__triggers_and_analytics_views.sql`](../backend/src/main/resources/db/migration/V3__triggers_and_analytics_views.sql), file [`V4__refine_analytics_views.sql`](../backend/src/main/resources/db/migration/V4__refine_analytics_views.sql) chuẩn hóa lại `vw_dashboard_zone_summary` (chống nhân bản fan-out khi JOIN `rooms` + `bookings`) và bổ sung đủ 5 cột Escrow (`refund_rate`, `refund_amount`, `partner_cost`, `platform_net_revenue`, `escrow_balance_diff`) trên `vw_dashboard_escrow_financials` khớp 100% với [`docs/kpi-dictionary.md`](../docs/kpi-dictionary.md).

---

## 2. Hướng dẫn chạy nhanh (Local PostgreSQL 16)

Yêu cầu: **Python 3.11+** (không cần cài thêm package ngoài thư viện chuẩn) và **Docker Desktop**.

### Bước 1 — Chạy Unit Test bộ luật tài chính (Đợt 1)
```bash
python -m unittest discover -s data-seed -p "test_*.py" -v
```

### Bước 2 — Khởi động PostgreSQL 16 & áp dụng Migration (`V1` → `V4`)
```bash
docker compose up -d
```
*(Khi chạy Spring Boot, Flyway tự động chạy `V1`–`V4`. Nếu nạp trực tiếp bằng `psql` qua Docker, chạy lần lượt 4 file trong `backend/src/main/resources/db/migration/`.)*

### Bước 3 — Sinh dữ liệu 23 bảng & nạp vào PostgreSQL 16 (Đợt 2)
```bash
# Chỉ xuất file SQL + summary JSON (data-seed/output/)
python data-seed/seed_data.py

# Sinh dữ liệu và nạp trực tiếp vào container angiangstay-postgres
python data-seed/seed_data.py --load-db
```

### Bước 4 — Chạy kiểm định chất lượng dữ liệu 5 lớp (`22/22 PASS`)
```bash
python data-seed/validate_data.py
```

---

## 3. Tài khoản Demo đăng nhập hệ thống

Tất cả tài khoản seed đều dùng mật khẩu chung đã mã hóa **BCrypt chuẩn Spring Security (strength = 10)**: **`AnGiang@2026`**

| Vai trò (`role`) | Email đăng nhập mẫu | Ghi chú |
|---|---|---|
| `ADMIN` | `admin@angiangstay.vn` | Quản trị viên duyệt Homestay, giải ngân Escrow UC17, xem BI Dashboard |
| `HOST` | `host01@angiangstay.vn` → `host15@angiangstay.vn` | 15 chủ Homestay (mỗi Host quản lý đúng 1 Homestay theo Ownership) |
| `CUSTOMER` | `khach001@angiangstay.vn` → `khach140@angiangstay.vn` | 140 khách du lịch + 4 tài khoản Affiliate (`khoa.review@angiangstay.vn`…) |

---

## 4. Kết quả định lượng & Kiểm định thực tế (`validate_data.py`: `22/22 PASS`)

| Lớp kiểm định | Kết quả thực tế trên PostgreSQL 16 |
|---|---|
| **Lớp 1 — Định lượng 23 bảng** | `4` phân khu, `12` điểm GPS, `15` Homestay, `30` hạng phòng, `40` phòng + `15` trải nghiệm (`55` sản phẩm/dịch vụ), `6` Blog SEO (`22` liên kết phòng), `3` Voucher, `4` Affiliate, `160` tài khoản, **`2.220` đơn BI** (`1.850 COMPLETED`, `250 CANCELLED`, `120 EXPIRED`), **`20` đơn Demo T12/2026**, **`51.000` `tracking_events` BI**, **`400` `security_logs`** đủ 5 loại. |
| **Lớp 2 — Toàn vẹn lịch & cách ly** | **`0`** trùng lịch `bookings ↔ bookings`, **`0`** xung đột `room_locks ↔ bookings`, **`0`** đơn `is_demo = TRUE` lọt vào BI Views, **`0`** lệch `vouchers.used_count` và `homestays.avg_rating`. |
| **Lớp 3 — Đối soát tài chính 0đ** | **`0`** đơn lệch Escrow (`2.100/2.100` đơn lệch `0 VNĐ`), **`0`** đơn Sàn lỗ (lãi ròng Sàn `466.312.760 VNĐ`), khớp tuyệt đối **View 1 = View 2 = View 4** (`3.002.473.000 VNĐ` tiền phòng; `3.332.663.000 VNĐ` GMV). |
| **Lớp 4 — Hợp lý kinh doanh & Mùa vụ** | Công suất phòng tổng **`56.08%`** (`4.060 / 7.240` đêm), ADR `739.525 VNĐ`, RevPAR `414.706 VNĐ`; đỉnh mùa vụ rõ rệt (**Vía Bà Châu Đốc** RevPAR `723k`, **Tết** `698k`, **30/04–01/05** `657k` vs **Ngày thường** `361k`); Lead time lễ **`22.6 ngày`** vs thường **`8.7 ngày`**; Phễu **`100% → 40% → 14% → 9% → 7%`**; `0` lỗi tracking ngược. |
| **Lớp 5 — Địa lý GPS An Giang** | `0` tọa độ ngoài tỉnh An Giang; khoảng cách Haversine cùng phân khu `0.17 – 13.26 km` (TB `3.89 km`). |

---

## 5. Ba nguyên tắc thiết kế dữ liệu BI (trọng tâm bảo vệ)

1. **Hai trục thời gian độc lập trên Dashboard:** Công suất phòng (`Occupancy Rate`) & `RevPAR` gom theo **`booking_nights.stay_date`** (đêm lưu trú thực tế), còn Phễu chuyển đổi & UTM gom theo **`tracking_events.event_time`** (thời điểm khách thao tác trên web).
2. **Sinh ngược `tracking_events` từ `bookings`:** Tạo toàn bộ đơn đặt phòng trước, sau đó sinh ngược chuỗi click phía trước (`event_time <= bookings.created_at`, chung `session_id`, `user_id`, `booking_id`), cuối cùng mới bổ sung ~`27.780` phiên không mua → khi lọc chéo (Cross-filter) UTM × Phân khu số liệu khớp 100%, không sinh số ảo.
3. **Tách biệt hoàn toàn 20 đơn Demo (`is_demo = TRUE`):** Nằm trong tháng `12/2026` để nhóm demo quét QR check-in/khóa lịch trực tiếp khi chấm bài, còn toàn bộ BI Views đều lọc `WHERE is_demo = FALSE` nên không làm nhiễu số liệu 02 quý đầu năm.
