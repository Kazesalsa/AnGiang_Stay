# Bộ Test Case Kiểm Thử Toàn Diện — ThatSon Trails (Frontend, Services, Security, SEO & Performance)

Tài liệu kiểm thử dùng cho **Chương 7 (Kiểm thử, Đánh giá & Demo hệ thống)** môn Thương mại điện tử (`ECOM430984`), đồng bộ trực tiếp với kịch bản tự động `frontend/tests/run-suite.mjs`.

- **Môi trường kiểm thử:**
  - Frontend: Next.js 15 App Router (`http://localhost:3000`)
  - Backend: Spring Boot 3.4.3 (`http://localhost:8080`) + PostgreSQL 16 (Docker)
- **Cách chạy kiểm thử tự động:**
  ```bash
  cd frontend
  npm run test:qa
  ```

---

## Nhóm A — Kiểm thử Chức năng & Tìm Bug UI/UX (Functional & Edge Cases)

| ID | Chức năng / Màn hình | Các bước thực hiện | Kết quả mong đợi | Mức độ |
| :--- | :--- | :--- | :--- | :---: |
| **FN-01** | Trang chủ (`/`) — Hero Slider & Search | Mở `/`, chọn phân khu `Tịnh Biên`, ngày nhận/trả hợp lệ, 2 khách → bấm **Tìm phòng** | Điều hướng sang `/homestays?zoneCode=TINH_BIEN&checkIn=...&checkOut=...&guests=2`, slider tự chuyển mỗi 6s không giật | High |
| **FN-02** | Chọn ngày ngược (Edge Case) | Tại Hero hoặc `BookingWidget`, chọn `checkIn >= checkOut` | Hệ thống tự đẩy `checkOut = checkIn + 1 ngày`, không gửi request âm đêm về Backend | High |
| **FN-03** | Lọc Homestay đa tiêu chí (`/homestays`) | Chọn pill phân khu + nhập từ khóa + chọn số khách `4` + mức giá `<= 750.000 ₫` | Danh sách cập nhật chính xác; nếu không có kết quả hiện Empty State kèm nút **Xóa toàn bộ bộ lọc** | High |
| **FN-04** | Chế độ dự phòng khi Backend tắt | Tắt Spring Boot (`localhost:8080`), mở `/`, `/homestays`, `/homestays/[slug]`, `/map`, `/blog` | Không crash 500/white-screen; hiển thị dữ liệu fallback khớp `seed_data.py` kèm badge thông báo chế độ xem trước | Medium |
| **FN-05** | Lịch trống 28 ngày (`RoomCalendar`) | Mở `/homestays/[slug]`, chuyển qua lại giữa phòng `P101`, `P102`, `P201` | Gọi `GET /api/v1/public/rooms/{roomId}/calendar`, tô màu đúng 4 trạng thái (`AVAILABLE`, `PENDING_HOLD`, `BOOKED`, `LOCKED`), không bấm được ngày đã đặt/khóa | Critical |
| **FN-06** | Tính giá linh hoạt (`Dynamic Pricing`) | Chọn phòng, chọn khoảng ngày có thứ 6/7 hoặc dịp lễ, thêm 1 trải nghiệm, nhập `ANGIANG10` → bấm **Áp dụng** | Gọi `POST /api/v1/public/pricing/preview`, hiện chi tiết từng đêm (`factor`), tiền phòng, tiền trải nghiệm, số tiền giảm Voucher và tổng thanh toán khớp công thức | Critical |
| **FN-07** | Giữ chỗ & Chống trùng lịch (Concurrency) | 2 tài khoản cùng đặt 1 phòng vật lý trùng ngày cùng lúc | Tài khoản 1 giữ chỗ thành công (`PENDING_HOLD` 15 phút); tài khoản 2 nhận thông báo lỗi xung đột (`409 Conflict`) từ ràng buộc `btree_gist` | Critical |
| **FN-08** | Đăng ký & Đăng nhập (`/register`, `/login`) | Đăng ký tài khoản mới (`CUSTOMER` hoặc `HOST`), mật khẩu < 8 ký tự → kiểm tra validate; sau đó đăng ký hợp lệ | Mật khẩu < 8 ký tự bị chặn; đăng ký hợp lệ set JWT Cookie + chuyển đúng về `/account` hoặc `/host` | High |
| **FN-09** | Portal Khách hàng (`/account`) — Hủy đơn | Mở đơn `CONFIRMED` hoặc `PENDING_HOLD`, bấm **Hủy đơn** → xác nhận | Gọi `POST /api/v1/bookings/{id}/cancel`, trạng thái đổi sang `CANCELLED`, hiển thị mức hoàn tiền theo mốc 48h/24h | High |
| **FN-10** | Portal Khách hàng — Gửi đánh giá | Chỉ đơn `COMPLETED` mới hiện nút **Viết đánh giá**; chọn 5 sao + nhập nhận xét → gửi | Gọi `POST /api/v1/reviews` thành công; đánh giá hiển thị tại trang chi tiết Homestay | Medium |
| **FN-11** | Portal Host (`/host`) — Check-in / Check-out | Đăng nhập `HOST`, vào tab **Đơn phòng & Check-in**: bấm `Xác nhận Check-in` rồi `Check-out & Đối soát` | Gọi đúng API `check-in`, `check-out`; đơn chuyển `COMPLETED` và sinh bản ghi đối soát 85/15 ở tab **Đối soát Escrow** | Critical |
| **FN-12** | Portal Host — Khóa / Mở khóa lịch phòng | Vào tab **Homestay & Khóa lịch**, chọn phòng + khoảng ngày + lý do → bấm **Khóa ngày chọn** → kiểm tra lịch public | Ngày bị khóa chuyển màu xám `LOCKED` trên trang khách; bấm **Mở khóa** thì trở lại `AVAILABLE` | High |
| **FN-13** | Portal Admin (`/admin`) — Duyệt & Giải ngân | Đăng nhập `ADMIN`, duyệt Homestay `PENDING` → `APPROVED`, giải ngân Payout `PENDING` → `PAID`, tạo & xóa Voucher | Các API `PATCH /approval`, `PATCH /release`, `POST/DELETE /vouchers` trả 200/201 và cập nhật ngay giao diện | High |

---

## Nhóm B — Kiểm thử Các Dịch vụ Tích hợp (Integrated Services)

| ID | Dịch vụ tích hợp | Cách kiểm thử | Tiêu chí PASS |
| :--- | :--- | :--- | :--- |
| **SV-01** | **Thanh toán PayOS VietQR** | Tạo đơn → vào `/checkout/[bookingId]` → kiểm tra sinh QR, STK, link PayOS, đồng hồ đếm ngược 15p và nút **Tôi đã chuyển khoản (Đồng bộ)** | `POST /api/v1/payments/create/{id}` trả `qrCode`/`checkoutUrl`; ảnh QR render rõ nét; `POST /sync` cập nhật đúng trạng thái |
| **SV-02** | **Bản đồ Leaflet + OpenStreetMap** | Mở `/`, `/homestays/[slug]`, `/map`; lọc phân khu, bấm pin Vàng (Homestay) & pin Xanh (Điểm tham quan) | Tile OSM tải `200 OK`; không lỗi `Map container is already initialized` (StrictMode); popup & thẻ preview nổi hiển thị đúng tọa độ GPS |
| **SV-03** | **Hợp đồng điện tử PDF + QR xác thực** | Ở `/account` hoặc `/checkout` (đơn `CONFIRMED`/`COMPLETED`), bấm **Hợp đồng PDF & QR** → bấm **In / Lưu PDF** | Modal hiện đủ thông tin 2 bên, bảng chi phí, chính sách hoàn hủy, mã chữ ký số `AGS-SIG-*` và mã QR quét ra JSON xác thực; bản in ẩn thanh toolbar (`@media print`) |
| **SV-04** | **Email tự động Cronjob (Backend)** | Kiểm tra `EmailAutomationScheduler` & bảng `email_logs` sau khi xác nhận thanh toán / trước check-in 24h / sau check-out | Bản ghi log đúng 4 loại `E_CONTRACT`, `CHECKIN_GUIDE`, `TOUR_UPSELL`, `REVIEW_REQUEST` dùng 4 template HTML Thymeleaf |
| **SV-05** | **Event Tracking SDK & UTM** | Mở `/?utm_source=facebook&utm_campaign=via_ba_2026&ref=KOL01` → vào xem Homestay → chọn phòng/voucher → mở `/admin` tab **Dashboard BI & Tracking** | Ghi nhận đủ chuỗi `page_view` → `product_view` → `add_to_cart` → `begin_checkout` → `purchase`, lưu đúng `utm_source=facebook`, `affiliate_code=KOL01`, `device_type` |
| **SV-06** | **Blog SEO gắn thẻ phòng (Internal Link)** | Mở `/blog` → vào 1 bài viết → bấm thẻ Homestay gợi ý cuối bài | Link có gắn sẵn `?utm_source=seo_blog&utm_campaign=<slug>`, tăng `viewCount` bài viết và chuyển mượt sang trang Homestay |

---

## Nhóm C — Kiểm thử Bảo mật & Phân quyền (Security)

| ID | Kịch bản bảo mật | Cách thực hiện | Kết quả mong đợi |
| :--- | :--- | :--- | :--- |
| **SC-01** | Truy cập API cần đăng nhập khi chưa có Token | Gọi `GET /api/v1/bookings/me` không gửi Cookie/Bearer | Trả `HTTP 401 UNAUTHORIZED` kèm JSON chuẩn `ApiResponse` |
| **SC-02** | Vượt quyền RBAC (Customer → Admin/Host) | Dùng token `CUSTOMER` gọi `/api/v1/admin/users` hoặc `/api/v1/host/bookings` | Trả `HTTP 403 FORBIDDEN`; giao diện `/host`, `/admin` hiển thị màn hình chặn quyền |
| **SC-03** | Chống tự đăng ký quyền ADMIN | Gửi `POST /api/v1/auth/register` với `role: "ADMIN"` | Backend từ chối hoặc ép về `CUSTOMER`, tuyệt đối không tạo tài khoản ADMIN |
| **SC-04** | Chống IDOR đơn đặt phòng | Customer A gọi `GET /api/v1/bookings/{bookingId_của_B}` | Backend kiểm tra Ownership (`OwnershipChecker`) và trả `403 Forbidden` |
| **SC-05** | Chống XSS ở Popup bản đồ & Review | Nhập `<script>alert(1)</script>` vào tên/nhận xét hoặc kiểm tra `escapeHtml` trong `LeafletMap.tsx` | Chuỗi HTML bị escape sạch, không thực thi script |
| **SC-06** | Thu hồi phiên ngay lập tức khi Logout / Khóa user | Gọi `POST /api/v1/auth/logout` hoặc Admin khóa user → dùng lại JWT cũ gọi `/api/v1/auth/me` | `token_version` đổi hoặc `is_locked=true` → Backend lập tức trả `401` |

---

## Nhóm D — Kiểm thử Technical SEO & Responsive

| ID | Hạng mục SEO / UI | Cách kiểm thử | Tiêu chí PASS |
| :--- | :--- | :--- | :--- |
| **SEO-01** | `robots.txt` & `sitemap.xml` | Truy cập `/robots.txt` và `/sitemap.xml` | Trả `200 OK`; `robots.txt` chặn `/admin`, `/host`, `/account`, `/checkout`; `sitemap.xml` liệt kê đủ trang tĩnh + slug Homestay + slug Blog |
| **SEO-02** | Meta tags & OpenGraph | Kiểm tra `<title>`, `<meta name="description">`, `og:title`, `og:image` trên `/`, `/homestays/[slug]`, `/blog/[slug]` | Mỗi trang có Title & Description riêng biệt, không trùng lặp |
| **SEO-03** | Structured Data JSON-LD | Kiểm tra `<script type="application/ld+json">` trong HTML SSR | Trang chủ có `WebSite`; Homestay có `LodgingBusiness` + `BreadcrumbList`; Blog có `Article` |
| **SEO-04** | Favicon & Assets | Kiểm tra `/icon.svg` và toàn bộ thẻ `<img>` | Không có ảnh vỡ hoặc `404` tài nguyên tĩnh |
| **SEO-05** | Responsive Multi-viewport | Kiểm tra trên 375px (Mobile), 768px (Tablet), 1440px (Desktop) | Không tràn ngang (`horizontal overflow = 0`), mobile hiện menu drawer gọn |
| **SEO-06** | Google Lighthouse Audit | Chạy Chrome DevTools Lighthouse trên bản production (`npm run build && npm start`) | SEO >= 90, Accessibility >= 90, Best Practices >= 90, Performance >= 85 |

---

## Nhóm E — Kiểm thử Hiệu năng & Chịu tải (Performance & Load)

| ID | Hạng mục đo hiệu năng | Thông số kiểm thử | Ngưỡng đạt (SLA) |
| :--- | :--- | :--- | :--- |
| **PF-01** | Thời gian phản hồi trang tĩnh (Static SSR) | Đo `TTFB` & tổng thời gian tải trên `/`, `/homestays`, `/experiences`, `/map`, `/blog` | p95 < 500 ms (production), < 1.500 ms (dev mode) |
| **PF-02** | Thời gian phản hồi trang động (Dynamic SSR) | Đo `/homestays/[slug]` và `/blog/[slug]` | p95 < 800 ms, không lỗi timeout |
| **PF-03** | Kiểm thử tải đồng thời (Concurrency Load) | Gửi 20 request đồng thời × 3 đợt vào các route chính & API public | Tỷ lệ lỗi = `0%`, p95 ổn định, không rò rỉ bộ nhớ |
| **PF-04** | Kích thước Bundle JS (First Load JS) | Kiểm tra báo cáo `next build` | Shared JS <= 120 kB, mọi route <= 150 kB |
| **PF-05** | Độ trễ API Backend (khi chạy đủ stack) | Đo `GET /api/v1/public/homestays`, `GET /public/zones`, `POST /public/pricing/preview` | p95 < 300 ms trên môi trường Local/Docker |
