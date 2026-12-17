# Use Case Diagram — Hệ thống Đặt phòng Homestay & Du lịch Bản địa (ThatSon Trails)

> **Phiên bản rút gọn chuẩn báo cáo (23 Use Case · `UC01`–`UC23`)** — 03 Role đăng nhập (`Customer`, `Host` tự check-in/check-out, `Admin`) + `Guest` và 04 tác nhân ngoài (`Bản đồ OpenStreetMap`, `Cổng thanh toán VietQR Sandbox`, `SMTP Email`, `Hệ thống tự động (Cronjob)`).

![Use Case Diagram AnGiangStay](./diagrams/usecase-diagram.png)

- **Ảnh PNG:** [`diagrams/usecase-diagram.png`](./diagrams/usecase-diagram.png)
- **Mã nguồn PlantUML:** [`diagrams/usecase-diagram.puml`](./diagrams/usecase-diagram.puml)

## 1. Quy ước màu & Ký hiệu UML

- **Xanh dương nhạt**: Use Case chính của actor.
- **Vàng nhạt**: Use Case mở rộng (`<<extend>>`) hoặc phụ.
- **Xanh lá nhạt**: Use Case hệ thống dùng chung (`<<include>>`).
- **Đường nối actor – use case**: Đường thẳng **không có đầu mũi tên**.
- **Kế thừa actor**: Mũi tên tam giác rỗng từ `Customer` $\rightarrow$ `Guest` (không vẽ lặp dây Guest từ Customer).

## 2. Bảng ánh xạ đầy đủ 23 Use Case (`UC01` – `UC23`)

| Mã UC | Tên Use Case | Actor | Quan hệ |
|---|---|---|---|
| **UC01** | Đăng ký / Đăng nhập (RBAC, JWT) | Guest *(Customer kế thừa)*, Host, Admin | — |
| **UC02** | Tìm kiếm, Lọc & Xem chi tiết Homestay / Trải nghiệm (04 phân khu, giá linh hoạt, lịch trống) | Guest *(Customer kế thừa)* | Không include UC03 |
| **UC03** | Xem bản đồ GPS (12 điểm + khoảng cách Haversine) | Guest *(Customer kế thừa)*, Bản đồ OpenStreetMap | Use case riêng |
| **UC04** | Đọc Blog SEO, Click thẻ phòng & Theo dõi UTM / Affiliate | Guest *(Customer kế thừa)* | Use case phụ (vàng) |
| **UC05** | Quản lý hồ sơ cá nhân | Customer | Use case riêng (không extend UC01) |
| **UC06** | Đặt phòng Homestay (Giỏ hàng & Giữ chỗ 15 phút) | Customer | `<<include>>` UC19, UC20, UC21 |
| **UC07** | Chọn thêm Trải nghiệm bản địa | Customer *(qua UC06)* | `<<extend>>` UC06 |
| **UC08** | Áp dụng mã Voucher | Customer *(qua UC06)* | `<<extend>>` UC06 |
| **UC09** | Quản lý đơn, Xem / Tải Hợp đồng PDF & Quét QR kiểm chứng | Customer | — |
| **UC10** | Hủy phòng & Tính hoàn tiền (80% / 50% / 0%) | Customer *(qua UC09)* | `<<extend>>` UC09; `<<include>>` UC22 |
| **UC11** | Đánh giá Homestay (1–5 sao, 1 lần/đơn COMPLETED) | Customer *(qua UC09)* | `<<extend>>` UC09 |
| **UC12** | Quản lý Homestay, Hạng phòng, Giá gốc & Khóa lịch thủ công (Ownership) | Host | Giới hạn theo `host_id` |
| **UC13** | Vận hành Check-in / Check-out, Quét QR & Ghi nhận No-show | Host | `<<include>>` UC20, UC22 *(no-show → CANCELLED, hoàn 0%, đối soát giữ lại)* |
| **UC14** | Xem Doanh thu, Công suất & Lịch sử đối soát 85% | Host | — |
| **UC15** | Quản lý Người dùng, Duyệt Host & Danh mục (04 khu, 12 GPS, 15 Tour) | Admin | — |
| **UC16** | Quản lý Marketing & Nội dung (Blog SEO, Voucher, Affiliate, Mẫu Email) | Admin | Use case phụ (vàng) |
| **UC17** | Xác nhận giải ngân 85/15 cho Host | Admin | `<<include>>` UC22 |
| **UC18** | Xem BI Dashboard (05 biểu đồ, Lọc động, Cross-filter & Security Monitor) | Admin | Không include UC22 |
| **UC19** | Tính giá linh hoạt từng đêm (Dynamic Pricing, mục 3.3) | Hệ thống | `<<include>>` từ UC06 |
| **UC20** | Chống trùng lịch (DB), Giữ chỗ 15p, Đồng bộ WebSocket & Nhả EXPIRED (Cronjob 1p) | Hệ thống tự động (Cronjob) | `<<include>>` từ UC06, UC13 |
| **UC21** | Thanh toán VietQR Sandbox, Webhook HMAC, Tạo PDF ký số & Gửi Email tự động | VietQR Sandbox, SMTP Email, Cronjob | `<<include>>` từ UC06 |
| **UC22** | Đối soát Escrow 85/15 (COMPLETED & phần giữ lại CANCELLATION_RETAINED) | Hệ thống tự động (Cronjob) | `<<include>>` từ UC10, UC13, UC17 |
| **UC23** | Ghi nhận Event Tracking (5 bước phễu) & Nhật ký an toàn (`security_logs`) | Hệ thống tự động (Cronjob) | Chạy nền / ghi log |
