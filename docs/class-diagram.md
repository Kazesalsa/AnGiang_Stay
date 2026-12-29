# Class Diagram — Hệ thống Đặt phòng Homestay & Du lịch Bản địa (ThatSon Trails)

> **Bối cảnh phân quyền:** Đã bỏ vai trò Lễ tân (`RECEPTIONIST`). Hệ thống sử dụng đúng **03 Role**: `CUSTOMER`, `HOST` (tự check-in/check-out), `ADMIN`.

![Class Diagram AnGiangStay](./diagrams/class-diagram.png)

- **Ảnh PNG tổng hợp (30 lớp + 9 enum):** [`diagrams/class-diagram.png`](./diagrams/class-diagram.png)
- **Mã nguồn PlantUML (chỉnh sửa):** [`diagrams/class-diagram.puml`](./diagrams/class-diagram.puml)

## 1. Cấu trúc 06 Khung nghiệp vụ + Shared Enumerations

1. **Người dùng, Phân quyền & Affiliate:** `User`, `Affiliate`
2. **Địa bàn, Lưu trú, Trải nghiệm & Quy tắc giá:** `Zone`, `Attraction`, `Homestay`, `Experience`, `RoomType`, `Room`, `RoomLock`, `PricingRule`
3. **Đặt phòng, Giá đêm, Tour kèm & Khuyến mãi:** `Booking`, `BookingNight`, `BookingExperience`, `Voucher`
4. **Dịch vụ nghiệp vụ cốt lõi:** `DynamicPricingService`, `BookingHoldService`, `EscrowSettlementService`, `PaymentWebhookService`, `ContractService`, `SmtpEmailService`
5. **Thanh toán, Đối soát Escrow, Hợp đồng, Email & Nội dung:** `Payment`, `Payout`, `Contract`, `EmailLog`, `Review`, `BlogPost`
6. **Phân tích BI Dashboard & Giám sát An toàn:** `TrackingEvent`, `SecurityLog`, `AnalyticsService`, `SecurityLogService`
7. **Shared Enumerations (9 enum, không kéo dây nối):** `Role`, `ApprovalStatus`, `DiscountType`, `BookingStatus`, `PaymentStatus`, `PayoutStatus`, `PayoutType`, `EmailType`, `SecurityEventType`

## 2. Các quyết định đã chốt & Đồng bộ mã nguồn Backend (`V1–V8`)

- **Kiến trúc tổng thể:** Gồm **22 lớp Entity + 08 lớp Service = 30 lớp** và **09 Enumeration** (07 PostgreSQL ENUM + 02 Java ENUM `ApprovalStatus`, `DiscountType`).
- **`BookingHoldService` & `Booking`:** Gỡ bỏ `RealtimeGateway` và `handleCheckInQr()` không có trong code thực tế; đồng bộ các phương thức `createBookingHold`, `releaseExpiredHolds`, `cancelBooking`, `checkIn`, `checkOut`, `markNoShow`; bổ sung 5 cột attribution (`utmSource`, `utmMedium`, `utmCampaign`, `sessionId`, `deviceType`) trên `Booking`.
- **`RoomLock` & `Homestay`:** Bổ sung thực thể `RoomLock` (`Room 1 — 0..* RoomLock`, `BookingHoldService ..> RoomLock`); cập nhật `Homestay` với 4 trường media/địa chỉ (`address`, `description`, `thumbnailUrl`, `galleryUrls`), `approvalStatus : ApprovalStatus`, `avgRating`, và `+ submitForApproval() : void`.
- **`Voucher`, `Payment`, `Payout`, `Contract`, `EmailLog`:** Đồng bộ `Voucher` (`discountType : DiscountType`, `discountValue`), `Payment.webhookTimestamp : LocalDateTime`, `Payout.commissionRate`, `Contract.signedAt`, `EmailLog.recipientEmail`.
- **`SmtpEmailService`, `AnalyticsService` & `SecurityLogService`:** Đổi tên `EmailSchedulerService` → `SmtpEmailService` (`sendTemplateEmail`, `sendCheckinGuideEmails`, `sendTourUpsellEmails`; `REVIEW_REQUEST` gửi khi check-out, kiểm tra `EmailLog` chống gửi trùng); đổi tên `AnalyticsBiService` → `AnalyticsService` và bổ sung `SecurityLogService` (`REQUIRES_NEW`).
- **`BlogPost` – `Homestay`:** Giữ quan hệ nhiều–nhiều `BlogPost 0..* — 0..* Homestay` (nhãn `gợi ý`).
- **Bố cục dây nối:** Toàn bộ dây nối chạy gọn trong hành lang giữa các khung (không chạy vòng ngoài khung, không đè tiêu đề).
