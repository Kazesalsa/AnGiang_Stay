# Frontend & Digital Marketing (SV2) — ThatSon Trails

Giao diện web xây dựng bằng **Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 + Leaflet OSM**, kết nối trực tiếp với Backend Spring Boot (`http://localhost:8080`).

## Cài đặt & Chạy Local

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.

## Cấu trúc thư mục (tách biệt để dễ merge vào `develop`, hạn chế conflict)

```text
frontend/src/
├── app/
│   ├── page.tsx                  # 1. Trang chủ (Hero + Search + 4 Phân khu + Bản đồ + Voucher + Blog)
│   ├── homestays/page.tsx        # 2. Tìm kiếm & Lọc Homestay đa tiêu chí
│   ├── homestays/[slug]/page.tsx # 3. Chi tiết Homestay + Lịch phòng + Dynamic Pricing + Leaflet + JSON-LD
│   ├── experiences/page.tsx      # 4. Trải nghiệm du lịch bản địa & Voucher
│   ├── map/page.tsx              # Bản đồ tương tác Split-Screen (Homestay + 12 điểm tham quan GPS)
│   ├── blog/                     # Cẩm nang du lịch chuẩn SEO + thẻ Homestay gợi ý
│   ├── checkout/[bookingId]/     # 5. Thanh toán PayOS VietQR + đếm ngược giữ chỗ 15p + đồng bộ
│   ├── account/page.tsx          # 6. Portal Khách hàng (Đơn hàng, Hủy, Đánh giá, Hợp đồng PDF + QR)
│   ├── host/page.tsx             # 7. Portal Chủ Homestay (Check-in/Out/No-show, Khóa lịch, Escrow 85/15)
│   ├── admin/page.tsx            # 8. Portal Admin & Dashboard BI
│   ├── robots.ts & sitemap.ts    # Technical SEO
├── components/
│   ├── analytics/AnalyticsSlot.tsx # Khu vực riêng để SV3 gắn 05 biểu đồ Apache ECharts (không đụng file SV2)
│   ├── booking/EContractModal.tsx  # Hợp đồng điện tử PDF + chữ ký số + mã QR xác thực
│   ├── homestay/                   # HomestayCard, RoomCalendar, BookingWidget, HomestayDetailClient
│   ├── map/LeafletMap.tsx          # Bản đồ Leaflet OpenStreetMap (SSR-safe, custom teardrop pins)
│   ├── layout/                     # SiteHeader, SiteFooter
│   ├── portal/PortalShell.tsx      # Khung sidebar cho Host & Admin
│   └── ui/                         # Reveal (scroll-reveal stagger), StatusBadge, QrCodeBox
├── lib/
│   ├── api.ts                    # Typed API client khớp 100% Backend DTO
│   ├── auth-context.tsx          # JWT HttpOnly Cookie + Bearer AuthProvider
│   ├── tracking.ts               # Event Tracking SDK (5 bước phễu + UTM + Device Type)
│   ├── media.ts & format.ts      # Bộ ảnh bản địa & định dạng VNĐ/ngày/phân khu
└── types/api.ts                  # TypeScript types đối chiếu 1:1 với Backend Java DTO
```
