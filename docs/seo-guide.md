# Cẩm Nang Triển Khai SEO Toàn Diện — ThatSon Trails (AnGiangStay)

Domain chính thức: **`https://thatsontrails.duckdns.org`**  
Phạm vi phụ trách: **SV2 — Frontend & Digital Marketing / SEO** (`ECOM430984`).

---

## 1. Những Nâng Cấp SEO Đã Triển Khai Trong Mã Nguồn (`frontend/`)

### 1.1 Technical SEO & Khả Năng Thu Thập (Crawlability / Indexability)
- **Chống đóng băng SSR/Sitemap rỗng khi build Docker (`force-dynamic` + cache runtime)**:
  - Các tuyến phụ thuộc dữ liệu động từ backend (`/`, `/blog`, `/map`, `/khu-vuc/*`, `/sitemap.xml`, `/feed.xml`) chạy `force-dynamic` kèm bộ nhớ đệm runtime an toàn (chỉ cache kết quả khác rỗng), nên ảnh Docker build độc lập không bao giờ xuất xưởng sitemap/RSS/HTML trống.
- **Đồng bộ đánh giá khách hàng (SSR UGC) với `LodgingBusiness` JSON-LD**:
  - Trang chi tiết `/homestays/[slug]` truyền sẵn `initialReviews` từ server vào SSR HTML để 100% nội dung đánh giá hiển thị khớp với trường `review` trong JSON-LD (tuân thủ chính sách Structured Data của Google).
- **Khắc phục triệt để lỗi CSR Bailout (SSR trắng HTML) trên `/homestays`, `/experiences` và `/homestays/[slug]`**:
  - Loại bỏ `useSearchParams()` gây rớt về `<Suspense fallback>` khi Next.js SSR; truyền `searchParams` trực tiếp từ Server Component để toàn bộ `<h1>`, danh sách homestay/trải nghiệm, đánh giá, ngày đặt phòng, liên kết nội bộ và JSON-LD xuất hiện 100% trong HTML SSR ban đầu.
- **Tối ưu Faceted Navigation trên `/homestays` và `/experiences`**:
  - `/homestays?zoneCode=CHAU_DOC` hợp nhất canonical về trang đích chuyên sâu `/khu-vuc/chau-doc`.
  - Các bộ lọc động phức hợp hoặc tham số không hợp lệ (`?keyword=...`, `?zoneCode=INVALID`, `/experiences?zoneCode=...`) gắn `robots: noindex, follow` + canonical sạch để không lãng phí ngân sách crawl và tránh trùng lặp nội dung.
- **Chống ẩn nội dung với Bot (`Reveal.tsx` & `ThatSonIntroOverlay`)**:
  - `Reveal` hiển thị sẵn `opacity-100` ở SSR và chỉ tạo hiệu ứng trượt nhẹ cho phần tử dưới màn hình sau khi mount.
  - Bổ sung danh sách bot (`Googlebot`, `Google-InspectionTool`, `GoogleOther`, `Bingbot`, `DuckDuckBot`, `Applebot`, `Zalo`, `facebookexternalhit`, `OAI-SearchBot`, `PerplexityBot`...) để màn hình intro không bao giờ che LCP khi crawler hay công cụ GSC Live Test truy cập `/`.
- **Bộ biểu tượng vuông chuẩn Google Favicon / Apple Touch / PWA & `sitemap.xml`, `robots.txt`, `feed.xml`**:
  - Tạo đầy đủ icon vuông `/icon.svg`, `/icon-192.png`, `/icon-512.png`, `/apple-touch-icon.png` (180x180) phục vụ hiển thị favicon Google Search và PWA manifest.
  - `sitemap.xml` bao gồm 31 URL (4 trang đích `/khu-vuc/*`, `/gioi-thieu`, 15 homestay, 6 bài blog) kèm **Google Image Sitemap** (`<image:image><image:loc>`) cho toàn bộ ảnh đại diện & gallery homestay; dùng `lastmod` ổn định.
  - `robots.txt` mở quyền `/khu-vuc`, `/gioi-thieu`, `/feed.xml` và `/api/v1/public/` (để Googlebot WRS không báo lỗi bị chặn tài nguyên khi render lịch phòng) đồng thời chặn `/admin`, `/host`, `/account`, `/checkout`, `/payment`, `/contracts`, `/api/v1/public/tracking`, `/api/v1/public/contracts` và các API riêng tư.
  - Bổ sung **RSS 2.0 Feed** tại `/feed.xml` (khai báo `<link rel="alternate" type="application/rss+xml">`) giúp công cụ tìm kiếm và kênh tổng hợp tự động phát hiện bài mới.
  - Bổ sung `max-image-preview: large`, `max-snippet: -1`, `max-video-preview: -1` cho `googleBot` nhằm tối đa diện tích hiển thị trên kết quả tìm kiếm Google.
  - Tích hợp sẵn giao thức **IndexNow** với khóa xác thực tại `https://thatsontrails.duckdns.org/7a9f4c2e8b1d4a6f9e3c5b7d2a8f1e4c.txt` và script gửi hàng loạt `npm run seo:indexnow`.

### 1.2 Kiến Trúc Trang Đích & Bao Phủ Từ Khóa Đa Truy Vấn ("Search Nhiều Cách Vẫn Ra")
- **04 Trang Đích Phân Khu Chuyên Sâu (`/khu-vuc/[slug]`)**:
  - `/khu-vuc/chau-doc` — Homestay Châu Đốc, Núi Sam, Miếu Bà Chúa Xứ, Làng Chăm Châu Giang.
  - `/khu-vuc/tinh-bien` — Homestay Tịnh Biên, Rừng Tràm Trà Sư, Thiên Cấm Sơn (Núi Cấm).
  - `/khu-vuc/tri-ton` — Homestay Tri Tôn, Hồ Tà Pạ, Cánh đồng thốt nốt, Gà đốt Ô Thum.
  - `/khu-vuc/long-xuyen` — Homestay Long Xuyên, Cù Lao Ông Hổ, Chợ nổi Long Xuyên.
- **Trang Thương Hiệu & Hỏi Đáp (`/gioi-thieu`)**:
  - Bao phủ tự nhiên mọi biến thể thương hiệu (**ThatSon Trails**, **Thất Sơn Trails**, **AnGiangStay**, **An Giang Stay**) và các truy vấn về PayOS VietQR, hợp đồng điện tử QR, chính sách hủy phòng và đăng ký Chủ nhà.
- **Liên kết nội bộ theo mô hình Hub & Spoke**:
  - `SiteFooter`, `HomeClient`, `/homestays`, `/experiences`, `/blog` đều liên kết trực tiếp tới 4 `/khu-vuc/*`.
  - Trang chi tiết Homestay (`/homestays/[slug]`) hiển thị thêm **Homestay tương tự cùng phân khu** + **Cẩm nang du lịch khu vực**.
  - Trang chi tiết Blog (`/blog/[slug]`) hiển thị thêm **Thẻ khám phá khu vực** + **Bài viết cẩm nang liên quan**.
  - Trang Bản đồ (`/map`) bổ sung thẻ `<a href="/homestays/...">` để bot thu thập thẳng từ danh sách bản đồ.

### 1.3 Dữ Liệu Có Cấu Trúc (Structured Data JSON-LD)
- `/`: `WebSite` (kèm `alternateName` & `SearchAction`), `TravelAgency` (kèm `logo`, `areaServed`, `address`), `ItemList`, `FAQPage` (khớp 100% mục FAQ hiển thị).
- `/khu-vuc/[slug]`: `TouristDestination` (kèm `includesAttraction` + tọa độ GPS), `ItemList`, `FAQPage`, `BreadcrumbList`.
- `/homestays/[slug]`: `LodgingBusiness` (đủ bộ ảnh gallery, `amenityFeature`, `makesOffer`, `checkinTime`/`checkoutTime`, `containedInPlace`, `aggregateRating`, `review`) + `BreadcrumbList` 4 cấp.
- `/blog/[slug]`: `Article` (đủ `publisher.logo`, `inLanguage`, `wordCount`, `datePublished`, `dateModified`, `about`) + `BreadcrumbList`.
- `/experiences`, `/map`, `/homestays`, `/blog`, `/gioi-thieu`: đầy đủ `BreadcrumbList` và `ItemList` (`TouristTrip` / `TouristAttraction` / `AboutPage`).

---

## 2. Quy Trình Bắt Buộc Ngoài Mã Nguồn Để Web Lên Google Khi Tìm Ở Tab Ẩn Danh

> **Lưu ý thực tế:** Mã nguồn SEO dù hoàn hảo 100% thì Google **vẫn không tự tìm thấy** một tên miền `.duckdns.org` mới nếu chưa khai báo Google Search Console và chưa có liên kết ngoài (backlink) trỏ về. Hãy thực hiện đầy đủ **5 bước** dưới đây ngay sau khi deploy code mới lên EC2.

### Bước 1 — Deploy code mới lên AWS EC2 & chạy kiểm toán tự động
1. Trên máy chủ EC2:
   ```bash
   cd ~/AnGiang_Stay
   git pull origin develop
   ./deploy/aws/deploy-ec2.sh
   ```
2. Từ máy tính cá nhân (trong thư mục `frontend/`), kiểm tra toàn bộ live production:
   ```bash
   npm run seo:audit -- https://thatsontrails.duckdns.org
   ```
   Tất cả mục phải báo **`PASS`** (đặc biệt xác nhận `/homestays` và `/experiences` đã có `H1` trong SSR HTML, `/khu-vuc/*`, `/gioi-thieu`, `/feed.xml` và file IndexNow trả `200 OK`).

### Bước 2 — Khai báo & Yêu cầu lập chỉ mục trên Google Search Console (QUAN TRỌNG NHẤT)
1. Truy cập [Google Search Console](https://search.google.com/search-console) → **Thêm tài sản (Add property)** → chọn loại **Tiền tố URL (URL prefix)** → nhập chính xác:
   ```text
   https://thatsontrails.duckdns.org
   ```
2. **Xác minh quyền sở hữu (chọn 1 trong 2 cách):**
   - **Cách A — File HTML tĩnh (khuyến nghị, chạy ngay không cần sửa `docker-compose.prod.yml`):**
     - Tải file `googleXXXXXXXXXXXX.html` từ GSC → lưu vào `frontend/public/googleXXXXXXXXXXXX.html` → commit, push & chạy `./deploy/aws/deploy-ec2.sh` → quay lại GSC bấm **Xác minh (Verify)**.
   - **Cách B — HTML Meta Tag (đã hỗ trợ sẵn trong `layout.tsx` & `frontend/Dockerfile`):**
     - Copy chuỗi `content="..."` trong thẻ `<meta name="google-site-verification" content="MA_XAC_MINH" />`.
     - Lưu ý: nếu build qua `deploy/aws/docker-compose.prod.yml`, cần truyền thêm `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` vào `services.frontend.build.args` của compose rồi build lại container `frontend`.
3. **Gửi Sitemap:**
   - Trong GSC → menu **Sơ đồ trang web (Sitemaps)** → nhập `sitemap.xml` → bấm **Gửi (Submit)**.
   - Kiểm tra trạng thái chuyển sang **Thành công (Success)** và hiển thị đủ **30+ URL được phát hiện**.
4. **Yêu cầu lập chỉ mục thủ công (URL Inspection → Request Indexing)** cho **10 URL ưu tiên nhất** (làm liên tiếp trong 1–2 ngày, Google giới hạn khoảng 10–12 lượt/ngày):
   1. `https://thatsontrails.duckdns.org/`
   2. `https://thatsontrails.duckdns.org/homestays`
   3. `https://thatsontrails.duckdns.org/khu-vuc/chau-doc`
   4. `https://thatsontrails.duckdns.org/khu-vuc/tinh-bien`
   5. `https://thatsontrails.duckdns.org/khu-vuc/tri-ton`
   6. `https://thatsontrails.duckdns.org/khu-vuc/long-xuyen`
   7. `https://thatsontrails.duckdns.org/experiences`
   8. `https://thatsontrails.duckdns.org/map`
   9. `https://thatsontrails.duckdns.org/blog`
   10. `https://thatsontrails.duckdns.org/gioi-thieu`
   - Ngày hôm sau yêu cầu thêm các bài blog và homestay chủ lực (VD: `/blog/kinh-nghiem-di-rung-tram-tra-su-tinh-bien-tu-a-den-z`, `/homestays/huong-tram-homestay-tra-su`).

### Bước 3 — Khai báo Bing Webmaster Tools & bắn IndexNow (Lên tìm kiếm trong 1–24 giờ!)
1. Truy cập [Bing Webmaster Tools](https://www.bing.com/webmasters) → chọn **Import your sites from Google Search Console** (1 cú click, không cần xác minh lại!).
   - *Lưu ý:* Bing cấp chỉ mục cho cả **Bing, DuckDuckGo, Yahoo, Ecosia và Cốc Cốc** (một phần).
2. Chạy lệnh **IndexNow** có sẵn để đẩy ngay toàn bộ 30+ URL lên Bing/DuckDuckGo/Yandex:
   ```bash
   cd frontend
   npm run seo:indexnow
   ```
   Kết quả báo `[PASS] IndexNow đã tiếp nhận ... URL (HTTP 200/202)` là thành công.

### Bước 4 — Tạo Backlink & Tín Hiệu Thực Thể (Entity Signals) Giúp Google Tin Cậy & Xếp Hạng Cao
Google hiện đã thu thập repository GitHub của nhóm (`github.com/Kazesalsa/AnGiang_Stay`). Hãy tận dụng ngay các nguồn uy tín cao (DA cao) để Googlebot liên tục quét và tăng thứ hạng:
1. **GitHub Repository (`Kazesalsa/AnGiang_Stay`) — Tác dụng nhanh nhất:**
   - Vào phần **About (bánh răng góc phải trên)** của repo GitHub → điền ô **Website**: `https://thatsontrails.duckdns.org` → thêm Topics: `thatson-trails`, `angiangstay`, `an-giang`, `homestay-booking`, `vietnam-travel`.
   - Thêm link sống `[Trải nghiệm ThatSon Trails trực tiếp](https://thatsontrails.duckdns.org)` vào đầu file `README.md` của repo.
2. **Bài viết chia sẻ kèm link (Content + Backlink ngữ cảnh):**
   - Đăng 1 bài giới thiệu dự án / cẩm nang du lịch An Giang kèm link về `https://thatsontrails.duckdns.org` và các trang `/khu-vuc/*` lên:
     - **Viblo.asia** hoặc **Dev.to** / **Medium** (Google index cực nhanh trong 24h)
     - **LinkedIn** (bài post công khai + mục Projects trên profile của các thành viên)
     - **Facebook Page / Nhóm du lịch An Giang** (nhớ gắn UTM từ công cụ *Link chiến dịch* cuối mỗi bài Blog để lên luôn Dashboard BI!)
     - **YouTube** (nếu nhóm có video demo đồ án → đặt link `https://thatsontrails.duckdns.org` ở dòng đầu phần Mô tả).
3. **Kiểm tra Rich Results & Social Preview:**
   - [Google Rich Results Test](https://search.google.com/test/rich-results): dán URL `/` , `/khu-vuc/tinh-bien`, `/homestays/huong-tram-homestay-tra-su`, `/blog/kinh-nghiem-di-rung-tram-tra-su-tinh-bien-tu-a-den-z` để xác nhận không có lỗi JSON-LD.
   - [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/): dán link để nạp ảnh OG sắc nét khi share Facebook/Zalo.

> **Mẹo nâng tầm dài hạn (tùy chọn):** Tên miền miễn phí `.duckdns.org` hoàn toàn có thể lên Google khi làm đủ Bước 2–4 (đặc biệt các truy vấn thương hiệu + đuôi dài). Nếu nhóm muốn thứ hạng tự nhiên cao hơn nữa cho từ khóa cạnh tranh mạnh (như `"homestay An Giang"` cạnh tranh với Traveloka/Booking.com), cân nhắc gắn thêm tên miền riêng (`.id.vn` miễn phí/rất rẻ cho sinh viên Việt Nam hoặc `.io.vn` / `.com`) trỏ về cùng IP EC2 và redirect 301 từ `.duckdns.org` sang tên miền mới.

### Bước 5 — Bộ Truy Vấn Kiểm Tra Trên Tab Ẩn Danh (Incognito Checklist)

Sau khi hoàn tất Bước 2–4 (thường **1–24 giờ** trên Bing/DuckDuckGo và **2–7 ngày** trên Google), mở **Chrome Tab Ẩn Danh (`Ctrl + Shift + N`)** và kiểm tra lần lượt các nhóm truy vấn sau:

1. **Kiểm tra đã vào chỉ mục chưa (Index Check):**
   - `site:thatsontrails.duckdns.org`
2. **Truy vấn thương hiệu & biến thể tên:**
   - `ThatSon Trails`
   - `Thất Sơn Trails`
   - `AnGiangStay`
   - `ThatSon Trails An Giang`
   - `thatsontrails.duckdns.org`
3. **Truy vấn thương hiệu + khu vực / tính năng:**
   - `ThatSon Trails Châu Đốc`
   - `ThatSon Trails Trà Sư Tịnh Biên`
   - `ThatSon Trails Hồ Tà Pạ Tri Tôn`
   - `ThatSon Trails Cù Lao Ông Hổ Long Xuyên`
   - `ThatSon Trails homestay VietQR`
4. **Truy vấn đuôi dài (Long-tail Organic Queries):**
   - `đặt phòng homestay An Giang thanh toán PayOS VietQR`
   - `homestay rừng tràm Trà Sư Tịnh Biên lịch trống real-time`
   - `homestay Châu Đốc Núi Sam hợp đồng điện tử`
   - `bản đồ homestay 12 điểm tham quan An Giang GPS`
   - `Hương Tràm Homestay Trà Sư ThatSon Trails`
   - `Trà Sư mùa xanh du ngoạn rừng tràm Tịnh Biên`
   - `cẩm nang lễ hội vía Bà Chúa Xứ Núi Sam 2026 ThatSon Trails`
