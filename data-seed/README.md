# Khởi tạo Danh mục Thực tế An Giang & Bộ luật Tài chính (`data-seed/`)

Thư mục quản lý **bộ luật tài chính chuẩn** và **script khởi tạo danh mục thực tế An Giang** cho nền tảng **ThatSon Trails** trên **PostgreSQL 16** (hoàn toàn **không** sinh đơn đặt phòng ảo, đánh giá ảo, khách hàng ảo hay log giả lập).

---

## 1. Cấu trúc tệp tin

```text
data-seed/
├── README.md                 # Tài liệu hướng dẫn khởi tạo danh mục
├── business_rules.py         # Quy tắc tính giá mùa vụ, Voucher, hoàn hủy & đối soát Escrow 85/15
├── golden_test_cases.json    # Bộ 17 tình huống kiểm thử nghiệp vụ tài chính
├── test_business_rules.py    # Unit test đối chiếu golden_test_cases.json
├── seed_data.py              # Khởi tạo danh mục thực tế An Giang (4 khu, 12 danh thắng, 15 Homestay thật)
├── validate_data.py          # Kiểm định tính toàn vẹn danh mục & tọa độ GPS An Giang
└── output/                   # (gitignored) File SQL khởi tạo danh mục (~25 KB) & seed_summary.json
```

---

## 2. Dữ liệu khởi tạo (100% Danh mục thật, 0 Giao dịch giả lập)

- **04 Phân khu An Giang:** `CHAU_DOC`, `TINH_BIEN`, `TRI_TON`, `LONG_XUYEN`.
- **12 Điểm tham quan GPS thực tế:** Miếu Bà Chúa Xứ, Chùa Tây An, Làng Chăm Châu Giang, Rừng Tràm Trà Sư, Núi Cấm, Chợ Tịnh Biên, Hồ Tà Pạ, Cánh đồng Thốt Nốt, Đồi Tức Dụp, Chợ nổi Long Xuyên, Khu lưu niệm Bác Tôn, Bảo tàng An Giang.
- **15 Homestay & Lodge có thật tại An Giang** (`30` hạng phòng, `40` phòng vật lý): Victoria Núi Sam Lodge, FaMi Nguyễn Homestay, Homestay Khoa Châu Đốc, Shelter Homestay Châu Đốc, Thoại Châu Homestay Núi Sam, Hương Tràm Homestay Trà Sư, Nhà Của Mây Homestay Núi Cấm, Phú Sĩ Homestay Núi Cấm, Thiên Cấm Sơn Camping & Homestay, Tuyết Anh Homestay Tri Tôn, Windy Hill Homestay Núi Tô, Th'Nốt Homestay Tri Tôn, Trần Trung Nghĩa Homestay Cù Lao Ông Hổ, Mộc Homestay Marina Long Xuyên, Lá Homestay Long Xuyên.
- **15 Trải nghiệm bản địa**, **07 Quy tắc giá mùa vụ**, **03 Mã Voucher** (`ANGIANG10`, `VIABA15`, `CHAOHE80K` — `used_count = 0`), **06 Bài Cẩm nang du lịch** (`view_count = 0`).
- **Tài khoản vận hành:** `1 ADMIN` (`admin@angiangstay.vn`) + `15 HOST` (`host01@angiangstay.vn` → `host15@angiangstay.vn`), mật khẩu mặc định `AnGiang@2026`. Toàn bộ đơn hàng, thanh toán PayOS, đánh giá và sự kiện hành vi đều ghi nhận trực tiếp từ người dùng thật trên hệ thống.

---

## 3. Lệnh chạy

```bash
# 1. Nạp danh mục thực tế vào PostgreSQL Docker container
python3 data-seed/seed_data.py --load-db

# 2. Kiểm định danh mục & tọa độ GPS An Giang
python3 data-seed/validate_data.py
```
