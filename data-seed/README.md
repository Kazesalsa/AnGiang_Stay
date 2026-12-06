# Data Seeding & Analytics Scripts (SV3)

Thư mục chứa script sinh dữ liệu mô phỏng **02 quý An Giang (`01/01/2026 – 30/06/2026`, 181 ngày)** và kiểm định chất lượng dữ liệu trước khi đưa vào Dashboard:
- 15 Homestay, 40 phòng vật lý, 15 trải nghiệm bản địa (55 sản phẩm/dịch vụ), 12 điểm tham quan GPS, 06 bài Blog SEO, 03 mã Voucher.
- ~2.200–2.250 đơn đặt phòng (`1.850 COMPLETED`, `250 CANCELLED`, `100–150 EXPIRED`, `check_out <= 01/07/2026`, công suất ~56%) + **20 đơn demo tháng 12/2026 (`is_demo = true`)**.
- ~50.000–60.000 `tracking_events` (phễu `100%–40%–14%–9%–7%`).
- ~400 `security_logs` (5 loại cảnh báo an toàn).
