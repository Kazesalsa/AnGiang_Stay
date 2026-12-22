# Data Seeding, Business Rules & Validation (`data-seed/`)

Bộ luật tài chính chuẩn và pipeline sinh – kiểm định dữ liệu 23 bảng cho **AnGiangStay** trên **PostgreSQL 16** (02 quý `01/01/2026 – 30/06/2026`, 181 ngày + 20 đơn Demo tháng `12/2026`). Yêu cầu **Python 3.11+** (chỉ dùng thư viện chuẩn) và Docker Postgres.

## Cấu trúc

| Tệp | Vai trò |
|---|---|
| `business_rules.py` | Giá động từng đêm (MAX, không nhân chồng), Voucher trần <= 15% tiền phòng, hoàn hủy/No-show UTC+7, Escrow 85/15 (lệch 0 VNĐ) |
| `golden_test_cases.json` | 17 tình huống vàng + biên No-show/Voucher (tham chiếu chung cho Python & Java) |
| `catalog.json` | Danh mục tĩnh An Giang (4 phân khu, 12 GPS, 15 Homestay kèm địa chỉ/mô tả/ảnh V5, 15 trải nghiệm, 6 blog, nhận xét) |
| `seed_data.py` | Sinh dữ liệu tất định (cùng `--seed` => cùng SQL) cho 23 bảng, tương thích V2–V4 (`--no-media`) và V5–V6 (mặc định) |
| `validate_data.py` | Kiểm định 5 lớp (24 tiêu chí) trên PostgreSQL: định lượng, toàn vẹn lịch/demo/SĐT #55/media #51, đối soát Escrow, mùa vụ BI, GPS |
| `test_business_rules.py` | Unit test tự động cho `business_rules.py` (golden cases + biên) và `seed_data.py` (không cần DB) |

## Chạy nhanh

```bash
# 1. Kiểm tra cú pháp & chạy unit test (không chạm DB)
python3 -m py_compile data-seed/*.py
python3 -m unittest discover -s data-seed -p "test_*.py" -v

# 2. Sinh SQL + summary JSON vào data-seed/output/ (dry-run, không chạm DB)
python3 data-seed/seed_data.py
# (Nếu DB mới chỉ chạy tới migration V4 chưa có 4 cột media V5: thêm --no-media)

# 3. Nạp vào PostgreSQL cục bộ (CHÚ Ý: lệnh sẽ TRUNCATE toàn bộ 23 bảng, bị chặn khi SPRING_PROFILES_ACTIVE=prod)
python3 data-seed/seed_data.py --load-db --yes-wipe

# 4. Kiểm định 5 lớp (24/24 PASS)
python3 data-seed/validate_data.py
```

## Tài khoản Demo (chỉ dùng ở môi trường local/demo)

Mật khẩu chung cho các tài khoản seed (BCrypt strength 10): **`AnGiang@2026`**.
> **Cảnh báo bảo mật:** Tuyệt đối **xóa hoặc đổi mật khẩu** toàn bộ tài khoản demo trước khi triển khai production; `seed_data.py --load-db` từ chối chạy khi `SPRING_PROFILES_ACTIVE=prod`.

| Vai trò | Email mẫu | Ghi chú |
|---|---|---|
| `ADMIN` | `admin@angiangstay.vn` | Duyệt Homestay, giải ngân Escrow, xem BI Dashboard |
| `HOST` | `host01@angiangstay.vn` → `host15@angiangstay.vn` | 15 chủ Homestay (1 Host / 1 Homestay) |
| `CUSTOMER` | `khach001@angiangstay.vn` → `khach140@angiangstay.vn` | 140 khách + 4 Affiliate (`khoa.review@angiangstay.vn`…) |

Tất cả 160 tài khoản đều có SĐT di động Việt Nam hợp lệ (`^0[35789]\d{8}$`) và **không trùng lặp** (tương thích `UNIQUE` trên `users.phone`, migration V6).

## Tóm tắt định lượng & kiểm định (`validate_data.py`: `24/24 PASS`)

- **Danh mục & giao dịch:** `4` phân khu, `12` GPS, `15` Homestay (đủ `address`, `description`, `thumbnail_url`, `gallery_urls` JSON array 5 ảnh), `30` hạng phòng, `40` phòng, `15` trải nghiệm, `6` blog, `3` voucher, `4` affiliate, `160` user, `2.220` đơn BI (`1.850 COMPLETED`, `250 CANCELLED`, `120 EXPIRED`), `20` đơn Demo T12/2026 (`is_demo = TRUE`, cách ly khỏi mọi BI View), `51.000` `tracking_events` BI (sinh ngược từ `bookings`, phễu `100-40-14-9-7%`), `400` `security_logs` đủ 5 loại.
- **Tài chính & BI:** `0` trùng lịch, `0` lệch Escrow (`platform_net_revenue >= 0`, tổng lãi ròng Sàn `466.312.760 VNĐ`), khớp tuyệt đối View 1 = View 2 = View 4 (`3.002.473.000 VNĐ` tiền phòng, `3.332.663.000 VNĐ` GMV), công suất `56.08%`, `0` tọa độ ngoài An Giang.
