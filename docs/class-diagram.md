# Class Diagram — Hệ thống Đặt phòng Homestay & Du lịch Bản địa (ThatSon Trails)

> **Bối cảnh phân quyền:** Đã bỏ vai trò Lễ tân (`RECEPTIONIST`). Hệ thống sử dụng đúng **03 Role**: `CUSTOMER`, `HOST` (tự check-in/check-out), `ADMIN`.

![Class Diagram AnGiangStay](./diagrams/class-diagram.png)

- **Ảnh PNG tổng hợp (28 lớp + 7 enum):** [`diagrams/class-diagram.png`](./diagrams/class-diagram.png)
- **Mã nguồn PlantUML (chỉnh sửa):** [`diagrams/class-diagram.puml`](./diagrams/class-diagram.puml)

## 1. Cấu trúc 06 Khung nghiệp vụ + Shared Enumerations

1. **Người dùng, Phân quyền & Affiliate:** `User`, `Affiliate`
2. **Địa bàn, Lưu trú, Trải nghiệm & Quy tắc giá:** `Zone`, `Attraction`, `Homestay`, `Experience`, `RoomType`, `Room`, `PricingRule`
3. **Đặt phòng, Giá đêm, Tour kèm & Khuyến mãi:** `Booking`, `BookingNight`, `BookingExperience`, `Voucher`
4. **Dịch vụ nghiệp vụ cốt lõi:** `DynamicPricingService`, `BookingHoldService`, `EscrowSettlementService`, `PaymentWebhookService`, `ContractService`, `EmailSchedulerService`
5. **Thanh toán, Đối soát Escrow, Hợp đồng, Email & Nội dung:** `Payment`, `Payout`, `Contract`, `EmailLog`, `Review`, `BlogPost`
6. **Phân tích BI Dashboard & Giám sát An toàn:** `TrackingEvent`, `SecurityLog`, `AnalyticsBiService`
7. **Shared Enumerations (không kéo dây nối):** `Role`, `BookingStatus`, `PaymentStatus`, `PayoutStatus`, `PayoutType`, `EmailType`, `SecurityEventType`

## 2. Các quyết định đã chốt & Đồng bộ ERD mới nhất

- **`EmailType`:** Chốt 04 giá trị (`E_CONTRACT`, `CHECKIN_GUIDE`, `TOUR_UPSELL`, `REVIEW_REQUEST`); bổ sung `+ sendReviewRequestCron() : int` vào `EmailSchedulerService` (gửi sau check-out, kiểm tra `EmailLog` chống gửi trùng).
- **`BlogPost` – `Homestay`:** Chốt quan hệ nhiều–nhiều `BlogPost 0..* — 0..* Homestay` (nhãn `gợi ý`).
- **Đồng bộ thuộc tính với ERD:** `User` (`phone`), `Booking` (`cancelledAt`, `checkedInBy`), `Payout` (`releasedBy`, `releasedAt`), `TrackingEvent` (`isDemo`), `BlogPost` (`authorId`, `content`), `Voucher` (`discountType`, `minOrder`), `Review` (`userId`); `Affiliate` không có `commissionRate`.
- **Bố cục dây nối:** Toàn bộ dây nối chạy gọn trong hành lang giữa các khung (không chạy vòng ngoài khung, không đè tiêu đề).
