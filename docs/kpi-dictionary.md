# Từ điển Công thức Nghiệp vụ & KPI — ThatSon Trails (KPI Dictionary)

> **Mục đích:** Tài liệu chuẩn duy nhất (*Single Source of Truth*) về công thức tính giá, Voucher, hủy phòng / No-show, đối soát Escrow 85/15 và chỉ số BI Dashboard cho cả **03 thành viên**:
> - **SV1 (`backend/`):** Cài đặt `DynamicPricingService`, `BookingHoldService`, `EscrowSettlementService`, `AnalyticsBiService` khớp 100% với [`data-seed/golden_test_cases.json`](../data-seed/golden_test_cases.json).
> - **SV2 (`frontend/`):** Hiển thị báo giá, breakdown thanh toán và vẽ 05 biểu đồ Dashboard ECharts đúng đơn vị, trục thời gian và chú thích.
> - **TV3 (`data-seed/`):** Dùng [`data-seed/business_rules.py`](../data-seed/business_rules.py) để sinh dữ liệu 02 quý (`01/01–30/06/2026`) + 20 đơn demo (`12/2026`) và kiểm định toàn vẹn tài chính.

---

## 1. Quy ước Chung (Múi giờ, Làm tròn & Toàn vẹn 0 đồng)

| Tham số | Giá trị chuẩn | Ghi chú |
|---|---|---|
| **Múi giờ hệ thống** | `Asia/Ho_Chi_Minh` (`UTC+7`) | Mọi mốc `check_in`, `14:00`, `22:00`, `valid_from/to`, `event_time` đều tính theo `UTC+7`. |
| **Đơn vị tiền tệ** | `VNĐ` (số nguyên, làm tròn đến `1 VNĐ`) | Trong Python dùng `Decimal`, trong Java dùng `BigDecimal` (không dùng `float`/`double`). |
| **Chế độ làm tròn** | `ROUND_HALF_UP` đến hàng đơn vị (`1 VNĐ`) | VD: `85008.5 -> 85009`; `85008.4 -> 85008`. |
| **Xử lý sai số lẻ ±1đ** | **Đẩy phần chênh ±1đ về Sàn** | Mọi phép chia (85/15, 20/80) tính phần đối tác/Host bằng `ROUND_HALF_UP`, phần còn lại = `Tổng - Phần đối tác/Host` để **tổng lệch luôn bằng đúng `0 VNĐ`**. |
| **Thời gian giữ chỗ** | `15 phút` (`PENDING_HOLD`) | Hết 15 phút chưa thanh toán → Cronjob chuyển `EXPIRED` và nhả phòng + nhả lượt Voucher. |

---

## 2. Giá động từng đêm (Dynamic Pricing — Mục 3.3)

### 2.1. Quy tắc lấy hệ số `MAX` (Không nhân chồng)
Với mỗi đêm lưu trú `stay_date` thuộc nửa khoảng `[check_in, check_out)` (số đêm `nights = check_out - check_in`):
- Xét tất cả quy tắc áp dụng được cho `(stay_date, zone_code)`.
- **Chỉ lấy 01 hệ số lớn nhất (`MAX`), tuyệt đối KHÔNG nhân chồng nhiều hệ số.**

> **Ví dụ chuẩn:** Đêm Thứ Bảy `2026-06-06` tại phân khu `CHAU_DOC` vừa là cuối tuần (`×1.20`) vừa rơi vào tuần Lễ Vía Bà Chúa Xứ (`×1.40`) → hệ số áp dụng là `MAX(1.40, 1.20) = 1.40` (không phải `1.40 × 1.20 = 1.68`).

### 2.2. Bảng hệ số giá động chuẩn năm 2026 (`pricing_rules`)

| Priority | Quy tắc (`rule_name`) | Phạm vi áp dụng (`zone_code`) | Khoảng đêm áp dụng (`stay_date`) | Hệ số (`multiplier`) |
|---:|---|---|---|---:|
| 5 | Lễ Vía Bà Chúa Xứ — Châu Đốc | `CHAU_DOC` | `2026-06-06` → `2026-06-12` | **`1.40`** |
| 5 | Cao điểm Tết Nguyên Đán | Toàn tỉnh (`NULL`) | `2026-02-16` → `2026-02-19` | **`1.40`** |
| 4 | Tuần lễ Tết Nguyên Đán (đêm còn lại) | Toàn tỉnh (`NULL`) | `2026-02-14` → `2026-02-22` | **`1.35`** |
| 3 | Nghỉ lễ 30/04 – 01/05 | Toàn tỉnh (`NULL`) | `2026-04-30` → `2026-05-01` | **`1.30`** |
| 2 | Lễ Vía Bà Chúa Xứ — Các khu khác | `TINH_BIEN`, `TRI_TON`, `LONG_XUYEN` | `2026-06-06` → `2026-06-12` | **`1.25`** |
| 1 | Cuối tuần (đêm Thứ Sáu, Thứ Bảy) | Toàn tỉnh (`NULL`) | Thứ 6 & Thứ 7 hằng tuần | **`1.20`** |
| 0 | Ngày thường (mặc định) | Toàn tỉnh (`NULL`) | Chủ Nhật → Thứ Năm | **`1.00`** |

### 2.3. Công thức tính tiền phòng & trải nghiệm

```text
factor(d, zone)        = MAX(tất cả hệ số hợp lệ của đêm d tại phân khu zone)
night_price(d)         = HALF_UP(base_price × factor(d, zone))
room_revenue           = SUM(night_price(d) với mọi d trong [check_in, check_out))

exp_subtotal(i)        = HALF_UP(unit_price(i) × quantity(i))
exp_partner_cost(i)    = HALF_UP(exp_subtotal(i) × (1 - margin_rate_snapshot(i)))  # mặc định 80%
exp_platform_margin(i) = exp_subtotal(i) - exp_partner_cost(i)                     # mặc định 20% + ±1đ đẩy về Sàn

experience_revenue     = SUM(exp_subtotal(i))
experience_margin      = SUM(exp_platform_margin(i))
partner_cost_completed = SUM(exp_partner_cost(i)) = experience_revenue - experience_margin
gross_amount           = room_revenue + experience_revenue
```

---

## 3. Quy tắc Voucher — Bảo vệ Sàn không bao giờ lỗ

### 3.1. Điều kiện hợp lệ
Một mã `vouchers` chỉ được áp dụng khi đồng thời thỏa mãn:
1. **Hiệu lực thời gian (`UTC+7`):** `valid_from <= now <= valid_to`
2. **Còn lượt sử dụng:** `used_count < usage_limit`
3. **Đạt đơn tối thiểu:** `gross_amount = (room_revenue + experience_revenue) >= min_order`

### 3.2. Trần giảm giá tối đa (`<= 15% × room_revenue`)
Vì hoa hồng tiền phòng của Sàn là `15%` (và sai số lẻ ±1đ đẩy về Sàn):

```text
host_room_base_85 = HALF_UP(room_revenue × 0.85)
max_voucher_cap   = room_revenue - host_room_base_85    # = 15% × room_revenue (tròn chính xác đến 1đ)
```

- **Voucher tiền cố định (`discount_type = 'FIXED'`):**
  - Nếu `discount_value > max_voucher_cap` → **TỪ CHỐI & BÁO LỖI** (`VOUCHER_EXCEEDS_PLATFORM_CAP`).
  - Nếu hợp lệ → `voucher_discount = HALF_UP(discount_value)`.
- **Voucher phần trăm (`discount_type = 'PERCENT'`):**
  - Tính `raw_discount = HALF_UP(room_revenue × discount_value / 100)`.
  - **Tự động chặn trần 15%:** `voucher_discount = MIN(raw_discount, max_voucher_cap)`.

```text
total_amount = room_revenue + experience_revenue - voucher_discount
```

> **Đảm bảo:** Vì `voucher_discount <= platform_commission`, lợi nhuận ròng của Sàn trên đơn hoàn thành luôn `platform_net_revenue = (platform_commission - voucher_discount) + experience_margin >= 0` — **Sàn không bao giờ bị lỗ.**

### 3.3. Vòng đời lượt dùng Voucher (`vouchers.used_count`)

| Sự kiện | Chuyển trạng thái đơn | Tác động lên `used_count` |
|---|---|---|
| Tạo đơn giữ chỗ 15p | `→ PENDING_HOLD` | `used_count = used_count + 1` *(khóa lượt ngay)* |
| Hết 15p chưa thanh toán | `PENDING_HOLD → EXPIRED` | `used_count = MAX(0, used_count - 1)` *(nhả lại lượt)* |
| Khách hủy đơn đã trả tiền / No-show | `CONFIRMED → CANCELLED` | **Giữ nguyên** *(KHÔNG hoàn lượt voucher)* |

---

## 4. Chính sách Hủy phòng & No-show (UTC+7)

Mốc đếm ngược chuẩn luôn là **`14:00:00` (`UTC+7`) ngày `check_in`**:

```text
checkin_deadline = datetime(check_in, 14:00:00, tz=UTC+7)
hours_before     = (checkin_deadline - cancel_at_vn)
```

| Điều kiện thời điểm hủy (`cancel_at_vn`) | Tỷ lệ hoàn (`refund_rate`) | Tỷ lệ giữ lại | Ghi chú |
|---|---:|---:|---|
| `hours_before >= 72 giờ` | **`0.80` (80%)** | 20% | Bao gồm đúng ranh giới `72h00m00s` |
| `24 giờ <= hours_before < 72 giờ` | **`0.50` (50%)** | 50% | Bao gồm đúng ranh giới `24h00m00s` |
| `hours_before < 24 giờ` | **`0.00` (0%)** | 100% | Hủy sát giờ hoặc sau `14:00` ngày nhận phòng |

### Quy tắc No-show (UC13)
- Mốc kích hoạt No-show: **`22:00:00` (`UTC+7`) ngày `check_in`**.
- Host **chỉ được phép** bấm ghi nhận No-show khi đồng thời thỏa:
  1. `booking.status == 'CONFIRMED'`
  2. `booking.checked_in_at IS NULL`
  3. `now_vn >= datetime(check_in, 22:00:00, tz=UTC+7)`
- Hệ quả: Đơn chuyển `status = 'CANCELLED'`, `refund_rate = 0.00` (phần tiền phòng hoàn `0 VNĐ`, giữ lại `100%` đối soát 85/15 với `payout_type = 'CANCELLATION_RETAINED'`; phần trải nghiệm mua kèm nếu có xử lý riêng theo `experience_refund_rate`).

---

## 5. Đối soát Escrow 85/15 & Đẳng thức Cân bằng Tuyệt đối

### 5.1. Đẳng thức bảo toàn dòng tiền (`assert_escrow_balanced`)
Với **100% đơn hàng đã thanh toán** (`COMPLETED` và `CANCELLED`):

$$\text{refund\_amount} + \text{host\_amount} + \text{platform\_net\_revenue} + \text{partner\_cost} = \text{total\_amount}$$

Sai lệch bắt buộc bằng **`0 VNĐ`** và `platform_net_revenue >= 0`.

### 5.2. Kiểm tra dữ liệu tài chính đầu vào (bắt buộc trước khi đối soát)

| Trường | Điều kiện bắt buộc |
|---|---|
| `room_revenue`, `experience_revenue` | `>= 0` |
| `voucher_discount` | `0 <= voucher_discount <= max_voucher_cap` (`15% × room_revenue`) |
| `experience_margin` *(đơn COMPLETED)* | `0 <= experience_margin <= experience_revenue` |
| `refund_rate` *(phòng)*, `experience_refund_rate` *(tour)* | `0.00 <= rate <= 1.00` |

### 5.3. Công thức cho từng trạng thái (Tách bạch Phòng & Trải nghiệm)

#### Trường hợp A — Đơn hoàn thành (`status = 'COMPLETED'`, `payout_type = 'COMPLETED_STAY'`)
```text
refund_rate                = 0.00 ; experience_refund_rate = 0.00
room_refund_amount         = 0    ; experience_refund_amount = 0 ; refund_amount = 0
base_room_amount           = room_revenue
host_amount                = HALF_UP(base_room_amount × 0.85)
platform_commission        = base_room_amount - host_amount            # ±1đ đẩy về Sàn
experience_retained_amount = experience_revenue
partner_cost               = experience_revenue - experience_margin
platform_net_revenue       = platform_commission + experience_margin - voucher_discount
```

#### Trường hợp B — Đơn hủy đã thanh toán / No-show (`status = 'CANCELLED'`, `payout_type = 'CANCELLATION_RETAINED'`)
Tách hoàn tiền và phân bổ theo từng dịch vụ để **Host Homestay không bao giờ hưởng phần tiền phạt của đối tác tour**:

$$\text{Refund}_{\text{total}} = \text{Refund}_{\text{room}} + \text{Refund}_{\text{experience}}$$

```text
# 1) Phần Phòng (áp mốc 80% / 50% / 0%, hoặc 0% nếu No-show)
net_room                   = room_revenue - voucher_discount
room_refund_amount         = HALF_UP(net_room × refund_rate)
room_retained_amount       = net_room - room_refund_amount
base_room_amount           = room_retained_amount
host_amount                = HALF_UP(base_room_amount × 0.85)
platform_commission        = base_room_amount - host_amount            # ±1đ đẩy về Sàn

# 2) Phần Trải nghiệm (áp chính sách hoàn riêng experience_refund_rate; mặc định 1.00 = hoàn 100%)
experience_refund_amount   = HALF_UP(experience_revenue × experience_refund_rate)
experience_retained_amount = experience_revenue - experience_refund_amount
partner_cost               = HALF_UP(experience_retained_amount × (1 - experience_margin_rate))
experience_margin          = experience_retained_amount - partner_cost # ±1đ đẩy về Sàn

# 3) Tổng hợp (khi experience_refund_rate = 1.00 mặc định -> partner_cost = 0, experience_margin = 0)
refund_amount              = room_refund_amount + experience_refund_amount
platform_net_revenue       = platform_commission + experience_margin
```

#### Trường hợp C — Giữ chỗ chưa trả / Hết hạn (`PENDING_HOLD`, `EXPIRED`)
- Không phát sinh `payout`, tất cả khoản thực thu / thực chi = `0`.

> **Ghi chú kiến trúc Backend (cho SV1):**
> - **Idempotency Voucher:** Khi tăng/nhả `vouchers.used_count` (`HOLD_CREATED`, `EXPIRED`), Backend phải bọc trong `@Transactional` và gắn khóa idempotency theo `booking_id` để một đơn không bao giờ trừ/nhả lượt hai lần khi gọi lặp API/Cronjob.
> - **Tách trạng thái:** Schema `V2` đã tách 3 trạng thái độc lập (`bookings.status`, `payments.status`, `payouts.status`); riêng hoàn tiền VietQR Sandbox ánh xạ trực tiếp sang `payments.status = 'REFUNDED'`.

---

## 6. Hệ thống KPI BI Dashboard (02 Quý: `01/01/2026 – 30/06/2026`)

### 6.1. Nguyên tắc bắt buộc cho mọi View & Biểu đồ
1. **Tách biệt 20 đơn Demo:** Mọi truy vấn BI **bắt buộc lọc `is_demo = FALSE`** (cả trên `bookings` và `tracking_events`) để 20 đơn demo tháng 12/2026 không làm nhiễu số liệu 6 tháng đầu năm.
2. **Hai trục thời gian độc lập:**
   - **Trục lưu trú (`booking_nights.stay_date`):** Dùng cho **Occupancy Rate** và **RevPAR** (phản ánh chính xác từng đêm phòng được lấp đầy, kể cả đơn ở vắt qua 2 tháng).
   - **Trục hành vi (`tracking_events.event_time`):** Dùng cho **Phễu chuyển đổi 5 bước** và **Traffic Attribution (UTM × Phân khu × Thiết bị)**.

### 6.2. Công thức chi tiết các chỉ số KPI

| KPI | Công thức chuẩn | Nguồn dữ liệu | Mục tiêu dữ liệu 02 quý |
|---|---|---|---|
| **Occupancy Rate (Công suất phòng)** | `SUM(occupied_room_nights) / (total_active_rooms × số_ngày)` | `booking_nights` + `bookings` (`COMPLETED`, `is_demo = FALSE`) + `rooms` (`is_active = TRUE`) | **~56%** (40 phòng × 181 ngày = 7.240 room-nights khả dụng) |
| **ADR (Giá phòng TB/đêm bán)** | `SUM(night_price) / SUM(occupied_room_nights)` | `booking_nights` (`COMPLETED`, `is_demo = FALSE`) | Tăng rõ ở mùa Tết, Vía Bà, 30/04–01/05 |
| **RevPAR (Doanh thu/phòng khả dụng)** | `SUM(night_price) / (total_active_rooms × số_ngày)` | `booking_nights` + `rooms` | `= Occupancy Rate × ADR` |
| **GMV (Tổng giá trị giao dịch)** | `SUM(room_revenue + experience_revenue)` | `bookings` (`COMPLETED`, `is_demo = FALSE`) | Phân bổ 04 phân khu An Giang |
| **Platform Net Revenue** | `SUM(platform_net_revenue)` *(Escrow 15% + Experience margin 20% - Voucher + 15% Retained)* | `bookings` + `payouts` + `booking_experiences` (`is_demo = FALSE`) | Luôn `>= 0` trên từng đơn |
| **Lead Time (Số ngày đặt trước)** | `AVG(check_in - DATE(created_at))` | `bookings` (`is_demo = FALSE`) | Phân tích hành vi đặt sớm dịp lễ |
| **Cancellation Rate** | `COUNT(CANCELLED) / COUNT(COMPLETED + CANCELLED)` | `bookings` (`is_demo = FALSE`) | ~11–12% (`~250 / ~2.100`) |
| **Phễu chuyển đổi 05 bước** | Đếm `DISTINCT session_id` theo 5 `event_name`: `page_view` → `homestay_view` → `select_room` → `start_checkout` → `booking_confirmed` | `tracking_events` (`is_demo = FALSE`) | **`100% → 40% → 14% → 9% → 7%`** (~50.000–60.000 events) |
| **Security Monitor** | Đếm sự cố theo `DATE(created_at)` × `event_type` (5 loại) | `security_logs` | ~400 bản ghi đủ 5 loại cảnh báo |

### 6.3. Quy tắc sinh ngược `tracking_events` từ `bookings` (đảm bảo Cross-filter chuẩn 100%)
- **Bước 1:** Sinh toàn bộ đơn đặt phòng (`bookings`) trước.
- **Bước 2:** Với mỗi đơn đã thanh toán / giữ chỗ, sinh ngược chuỗi sự kiện click phía trước (`event_time <= booking.created_at`) dùng chung `session_id`, `user_id`, `booking_id` và `utm_source / utm_campaign`.
- **Bước 3:** Sinh thêm các phiên không mua (~27.000 phiên dừng ở bước 1–4) để tổng thể đạt đúng tỷ lệ phễu `100%–40%–14%–9%–7%`.

---

## 7. Bộ kiểm thử chuẩn dùng chung cho SV1 & TV3

- **Cài đặt tham chiếu (Python):** [`data-seed/business_rules.py`](../data-seed/business_rules.py)
- **Tệp dữ liệu kiểm thử vàng (JSON):** [`data-seed/golden_test_cases.json`](../data-seed/golden_test_cases.json) *(17 tình huống phủ toàn bộ biên giá động, Voucher, mốc giờ hủy, tách hoàn tiền Phòng/Trải nghiệm, No-show, làm tròn ±1đ)*
- **Unit test tự động:** [`data-seed/test_business_rules.py`](../data-seed/test_business_rules.py)

Chạy kiểm thử cục bộ:
```bash
python -m unittest discover -s data-seed -p "test_*.py" -v
```
> **Dành cho SV1 (Java Spring Boot):** Đọc trực tiếp `data-seed/golden_test_cases.json` trong JUnit 5 để kiểm chứng `DynamicPricingService`, `Voucher`, và `EscrowSettlementService` cho ra kết quả khớp **từng đồng (0 VNĐ sai lệch)** với bộ luật này.
