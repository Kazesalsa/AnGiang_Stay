# Phân tích Insight & Đề xuất Kinh doanh — ThatSon Trails (Mục 6.5)

> **Phạm vi dữ liệu đối chiếu:** Kỳ **`01/01/2026 – 30/06/2026`** (181 ngày, `is_demo = FALSE`), toàn tỉnh (**4 phân khu, 15 Homestay, 40 phòng hoạt động, 7.240 đêm phòng sẵn có**), tất cả kênh tiếp thị (không dùng SEM).
>
> **Nguồn truy vấn:** Trích xuất trực tiếp từ cơ sở dữ liệu PostgreSQL vận hành của hệ thống (bộ dữ liệu kiểm thử chuẩn hóa Q1–Q2/2026) theo đúng logic SQL của `AnalyticsRepository.java` và các Analytical Views V3/V4. Sai lệch đối soát Escrow toàn kỳ bằng **`0 VNĐ`**.

---

## 1. Số liệu nền & Hành vi quan sát được

### 1.1. Hiệu quả vận hành & Mùa vụ (2026-01-01 → 2026-06-30)

- **[Từ dữ liệu]** Toàn kỳ đạt công suất **56,08%** (`4.060 / 7.240` đêm phòng), ADR **739.525 đ**, RevPAR **414.706 đ**, GMV đơn hoàn tất **3.332.663.000 đ** (`1.850` đơn `COMPLETED`, `250` đơn `CANCELLED` — tỷ lệ hủy **11,90%**, `120` đơn `EXPIRED` hết 15 phút giữ chỗ).
- **[Từ dữ liệu]** Thời gian đặt trước trung bình (**lead time**) đạt **10,18 ngày**; tỷ lệ đơn mua kèm trải nghiệm bản địa đạt **35,89%** (`664 / 1.850` đơn, doanh thu trải nghiệm **330.190.000 đ**).

| Phân nhóm mùa vụ | Số ngày | Đêm phòng bán | Công suất TB | RevPAR TB | ADR TB | Doanh thu phòng |
|---|---:|---:|---:|---:|---:|---:|
| **Tết Nguyên Đán** (`14/02 – 22/02`) | 9 | 271 | **75,28%** | **697.796 đ** | **926.961 đ** | 251.206.500 đ |
| **Lễ 30/04 – 01/05** | 2 | 59 | **73,75%** | 657.313 đ | 891.271 đ | 52.585.000 đ |
| **Lễ Vía Bà Chúa Xứ** (`06/06 – 12/06`) | 7 | 183 | 65,36% | 576.727 đ | 882.423 đ | 161.483.500 đ |
| **Cuối tuần (T6 – T7)** | 46 | 1.073 | 58,32% | 472.526 đ | 810.296 đ | 869.448.000 đ |
| **Ngày thường (CN – T5)** | 117 | 2.474 | **52,86%** | **356.357 đ** | 674.111 đ | 1.667.750.000 đ |
| **Toàn kỳ Q1–Q2/2026** | **181** | **4.060** | **56,08%** | **414.706 đ** | **739.525 đ** | **3.002.473.000 đ** |

*(117 ngày thường chiếm **64,6%** quỹ thời gian nhưng RevPAR chỉ bằng **51%** dịp Tết.)*

### 1.2. Phân bố theo 4 phân khu An Giang

| Phân khu | Homestay / Phòng | Đơn hoàn tất | Tỷ lệ hủy | Công suất 6T | Ngày thường | Vía Bà | RevPAR | GMV hoàn tất | Đánh giá TB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Châu Đốc – Núi Sam** | 5 / 14 | 627 | 11,32% | **53,95%** | **51,0%** | **72,5%** | 424.546 đ | **1.199.428.500 đ** (36%) | 4,42 |
| **Tịnh Biên – Trà Sư** | 4 / 11 | 529 | 11,98% | **58,81%** | 53,9% | 67,5% | **451.649 đ** | 988.612.500 đ | **4,45** |
| **Tri Tôn – Tà Pạ** | 3 / 8 | 369 | 11,51% | 54,77% | 52,6% | **51,8%** | 375.244 đ | 606.314.000 đ | 4,42 |
| **Long Xuyên – Cù Lao** | 3 / 7 | 325 | **13,33%** | 57,54% | 55,3% | 63,3% | 382.074 đ | 538.308.000 đ | 4,41 |

- **[Từ dữ liệu]** **Châu Đốc – Núi Sam** đứng #1 về quy mô GMV (`1.199.428.500 đ`) và bùng nổ dịp Vía Bà (`72,5%`, RevPAR `723.429 đ`), nhưng lại có **công suất 6 tháng thấp nhất** (`53,95%`) vì ngày thường chỉ đạt `51,0%`.
- **[Từ dữ liệu]** **Tri Tôn – Tà Pạ** dịp Vía Bà chỉ đạt **`51,8%`**, thấp hơn cả ngày thường (`52,6%`).

### 1.3. Phễu chuyển đổi 5 bước & Thiết bị

| Bước phễu | Phiên duy nhất | Tỷ lệ từ đầu phễu | Tỷ lệ qua bước kế (`Step CR`) | Ghi chú điểm rơi |
|---|---:|---:|---:|---|
| 1. Xem trang (`page_view`) | 29.876 | 100,00% | 100,00% | — |
| 2. Xem Homestay (`homestay_view`) | 11.876 | 39,75% | 39,75% | Rơi 60,25% |
| **3. Chọn phòng (`select_room`)** | **4.076** | **13,64%** | **34,32%** | **Rơi 65,68% (điểm nghẽn lớn nhất)** |
| 4. Bắt đầu đặt (`start_checkout`) | 2.576 | 8,62% | 63,20% | Rơi 36,80% |
| 5. Xác nhận (`booking_confirmed`) | 1.984 | 6,64% | **77,02%** | Rơi 22,98% |

> **Lưu ý đối soát:** **1.984 phiên `booking_confirmed`** phản ánh toàn bộ lượt xác nhận thanh toán thành công phát sinh trong Q1–Q2/2026, gồm **1.749 đơn hoàn tất lưu trú (`COMPLETED`)** và **235 đơn phát sinh hủy sau khi đã xác nhận (`CANCELLED`)**. Khi cộng thêm **101 đơn `COMPLETED`** và **15 đơn `CANCELLED`** đặt sớm trong giai đoạn `17/12–31/12/2025` để nhận phòng đầu tháng `01/2026`, số liệu khớp tuyệt đối với tổng **1.850 đơn hoàn tất** và **250 đơn hủy** ở Mục 1.1.

- **[Từ dữ liệu]** Phân bố thiết bị: **Mobile** chiếm **63,70%** (`19.032` phiên, `1.275` đơn, CR `6,70%`), **Desktop** chiếm **29,23%** (`8.732` phiên, `587` đơn, CR `6,72%`), **Tablet** chiếm **7,07%** (`2.112` phiên, `122` đơn, CR `5,78%`).
- **[Giả định]** Khách rời mạnh trước nút `select_room` vì trên màn hình điện thoại (63,70% phiên) họ vẫn chưa đủ thông tin rõ ràng về vị trí điểm tham quan, tổng chi phí thực tế sau hệ số giá động và chứng từ bảo đảm đặt cọc.

### 1.4. Nguồn Traffic UTM, Đối tác Affiliate & Cơ cấu dòng tiền Escrow

**Bảng nguồn khách hàng theo `utm_source` (không dùng SEM):**

| Nguồn (`utm_source`) | Phiên duy nhất | Số đơn | Tỷ lệ chuyển đổi (`CR`) | Doanh số (`attributed_gmv`) | Giá trị TB/đơn (`AOV`) |
|---|---:|---:|---:|---:|---:|
| `organic_seo` | **11.386** | **692** | 6,08% | **1.251.838.000 đ** | 1.809.014 đ |
| `facebook` | 6.569 | 420 | **6,39%** | 749.168.500 đ | 1.783.735 đ |
| `tiktok` | 4.855 | 299 | 6,16% | 534.418.000 đ | 1.787.351 đ |
| `direct` | 4.407 | 197 | 4,47% | 352.032.000 đ | 1.786.964 đ |
| `youtube` | 1.481 | 94 | 6,35% | 174.366.000 đ | **1.854.957 đ** |
| `email` (`email_tour_upsell`) | 1.178 | 47 | **3,99%** | 86.774.500 đ | 1.846.266 đ |
| **Tổng cộng** | **29.876** | **1.749** | **5,85%** | **3.148.597.000 đ** | **1.800.227 đ** |

> **Ghi chú đối soát (tránh hiểu nhầm khi đọc báo cáo):** Tổng **1.850 đơn (3.332.663.000 đ)** trên thẻ KPI Tổng quan được hạch toán theo **ngày nhận phòng (`check_in`)** trong Q1–Q2/2026 (chuẩn doanh thu ngành lưu trú), còn **1.749 đơn (3.148.597.000 đ)** ở bảng Nguồn khách UTM được tổng hợp theo **ngày tạo đơn (`created_at`)** trong kỳ (chuẩn đo chuyển đổi Marketing). Đúng **101 đơn chênh lệch (184.066.000 đ)** là các đơn khách đặt sớm trong giai đoạn **`17/12/2025 – 31/12/2025`** để lưu trú vào đầu tháng `01/2026`.

**Bảng hiệu quả Đối tác Affiliate (nguồn `affiliates.click_count` & `bookings.affiliate_id`):**

| Mã Affiliate | Kênh | Lượt click (`affiliates.click_count`) | Đơn chuyển đổi | Tỷ lệ CR (%) | GMV | AOV |
|---|---|---:|---:|---:|---:|---:|
| `BLOG_PHUOT_AG` | `organic_seo` | 11.400 | **188** | 1,65% | **343.898.500 đ** | 1.829.247 đ |
| `MIENTAY_TRAVEL` | `facebook` | 6.600 | 110 | **1,67%** | 206.729.000 đ | 1.879.355 đ |
| `KHOA_REVIEW_AG` | `tiktok` | 4.800 | 79 | 1,65% | 150.544.000 đ | **1.905.620 đ** |
| `ANGIANG_FOODIE` | `youtube` | 1.500 | **10** | **0,67%** | 15.976.000 đ | **1.597.600 đ** |
| **Tổng cộng** | — | **24.300** | **387** | **1,59%** | **717.147.500 đ** | **1.853.094 đ** |

*(Tỷ lệ click Affiliate chưa chuyển đổi trên toàn bộ 4 đối tác là **98,41%**.)*

- **[Từ dữ liệu]** **Cơ cấu dòng tiền Escrow:** Tổng thu **3.653.404.500 đ** = Trả Chủ nhà 85% (**2.705.437.585 đ**) + Doanh thu ròng Sàn (**466.312.760 đ**) + Đối tác Trải nghiệm (**264.152.000 đ**) + Hoàn tiền hủy đơn (**217.502.155 đ**), sai lệch **`0 đ`**.
- **[Từ dữ liệu]** Chi phí **Voucher (`77.155.400 đ`)** chiếm **16,16%** hoa hồng phòng 15% (`477.430.160 đ`), trong khi **biên lợi nhuận 20% từ trải nghiệm (`66.038.000 đ`)** tự bù lại **85,6%** chi phí Voucher.
- **[Giả định]** `ANGIANG_FOODIE` (ẩm thực YouTube) và `email_tour_upsell` chuyển đổi thấp do dẫn khách vào trang đích chưa khớp mạch nhu cầu (khách tìm món ăn/lịch trình nhưng trang đích lại bắt đặt phòng ngay).

### 1.5. Giám sát an toàn vận hành (`security_logs`, Lỗi thanh toán, Hủy đơn & Click ảo)

| Loại cảnh báo (`security_logs`) | Số lượng | Tỷ trọng | Mức rủi ro |
|---|---:|---:|---|
| `BRUTE_FORCE` (đăng nhập sai liên tiếp) | **130** | **32,50%** | CRITICAL |
| `BOOKING_SPAM` (spam giữ chỗ phòng) | 95 | 23,75% | WARNING |
| `UNAUTHORIZED_ACCESS` (truy cập trái phép / IDOR) | 75 | 18,75% | WARNING |
| `ABNORMAL_CANCELLATION` (hủy đơn bất thường) | 55 | 13,75% | WARNING |
| `WEBHOOK_SIGNATURE_ERROR` (sai chữ ký HMAC PayOS) | 45 | 11,25% | CRITICAL |
| **Tổng cộng** | **400** | **100,00%** | — |

- **[Từ dữ liệu]** Mật độ cảnh báo tăng vọt vào mùa cao điểm: **Tháng 2 (Tết) có `87` cảnh báo** (`40` cảnh báo trong 9 ngày Tết = **`4,44` cảnh báo/ngày**), **Tháng 6 (Vía Bà) có `75` cảnh báo** (`31` cảnh báo trong 7 ngày Vía Bà = **`4,43` cảnh báo/ngày**) — cao gấp **2,5 lần** ngày thường (`207 / 117 = 1,77` cảnh báo/ngày).
- **[Từ dữ liệu]** Lỗi thanh toán: **`43 / 2.143` giao dịch (`2,01%`)**, và **100% (`43/43`) giao dịch lỗi** có `status = FAILED` kèm `hmac_verified = FALSE` (trùng khớp với nhóm `WEBHOOK_SIGNATURE_ERROR`).
- **[Từ dữ liệu]** Hủy đơn tập trung cao độ: trong **`244` đơn hủy** (tính theo ngày hủy `cancelled_at` Q1–Q2) của `115` tài khoản, chỉ **`72` tài khoản hủy ≥ 2 đơn** đã chiếm **`201 / 244` đơn hủy (`82,38%`)** và rút **`170.884.405 đ / 212.971.755 đ` tổng tiền hoàn (`80,24%`)**. Trong đó **`16` tài khoản mức CRITICAL (≥ 4 đơn hủy)** tạo **`69` đơn hủy (`28,28%`)**, cao nhất **`6` đơn hủy/tài khoản**. *(Phân bổ 250 đơn hủy theo ngày `check_in`: hoàn `50%` = 101 đơn, hoàn `80%` = 87 đơn, hoàn `0%` = 62 đơn.)*
- **[Từ dữ liệu]** **Phát hiện click ảo (`suspiciousSessions`):** Trên dữ liệu vận hành Q1–Q2/2026 ghi nhận **`0` phiên** vượt ngưỡng `≥ 20 sự kiện / 0 đơn` (trạng thái **`NORMAL`**, tối đa `5` sự kiện/phiên trong `tracking_events`), chứng tỏ không phát sinh bot spam trực tiếp vào phễu đặt phòng web. Tuy nhiên, do `affiliates.click_count` có tới **`98,41%`** lượt click không chuyển đổi (`24.300` click / `387` đơn), giai đoạn tiếp theo nên mở rộng luật phát hiện click ảo sang cả tầng đếm click Affiliate (theo IP/fingerprint).
- **[Giả định]** Một bộ phận khách/đối thủ tận dụng cơ chế giữ chỗ 15 phút (`120` đơn `EXPIRED`, `95` log `BOOKING_SPAM`) và chính sách hoàn `80%/50%` để giữ phòng dự phòng nhiều nơi rồi hủy sát mốc.

---

## 2. Mâu thuẫn (Tension) & Phân tích gốc rễ (3 tầng "Tại sao?")

### Mâu thuẫn 1 — Phễu chuyển đổi & Mùa vụ / Phân khu
- **Tension:** Khách chủ động xem chi tiết Homestay (`11.876` phiên), trả ADR `882.423 – 926.961 đ/đêm` dịp lễ và khi đã chọn phòng thì chốt đơn tới `77,02%` — **nhưng lại rời bỏ `65,68%` ngay trước nút chọn phòng** và để trống `47,14%` quỹ phòng ngày thường (riêng Châu Đốc trống `49%` ngày thường).
- **Tại sao 1?** Khách dùng điện thoại (`63,70%` phiên) vẫn thiếu tự tin để khóa phòng ngay, còn ngày thường chưa có lý do đủ mạnh để đi ngoài dịp lễ.
- **Tại sao 2?** Đặt Homestay địa phương khác khách sạn chuỗi: khách lo vị trí xa điểm tham quan (Miếu Bà, Trà Sư, Tà Pạ), ảnh không giống thực tế, khó hình dung tổng tiền sau phụ thu và sợ mất cọc.
- **Tại sao 3 (Gốc rễ):** Khách đi theo nhóm/gia đình mang **nỗi sợ "đặt nhầm làm hỏng cả chuyến đi"** — họ cần bằng chứng xác thực tại chỗ (vị trí bản đồ thật, hợp đồng điện tử QR HMAC-SHA256, combo trải nghiệm trọn gói) trước khi bấm chọn phòng.

### Mâu thuẫn 2 — Chất lượng Traffic (UTM / Affiliate)
- **Tension:** Tệp khách xem nội dung dài (**YouTube** và **Email**) có **AOV cao nhất sàn (`1.854.957 đ` và `1.846.266 đ`)** — **nhưng `email_tour_upsell` lại có CR thấp nhất (`3,99%`) và đối tác YouTube `ANGIANG_FOODIE` lãng phí `99,33%` lượt click (CR `0,67%`)**.
- **Tại sao 1?** Người bấm link từ video ẩm thực hoặc email upsell có nhu cầu ban đầu khác hành động mà trang đích yêu cầu.
- **Tại sao 2?** Khách xem video ẩm thực đang tìm *"ăn gì, chơi gì"*, còn khách mở email upsell đang ở thời điểm chưa khớp lịch trình lưu trú; nhảy thẳng vào danh sách phòng chung làm họ thoát sau 1 lượt xem.
- **Tại sao 3 (Gốc rễ):** Khách nội dung sâu ra quyết định theo **trình tự "chốt lịch trình ăn – chơi → mới chọn chỗ ngủ gần tuyến đường"**; phá vỡ mạch tâm lý này biến traffic giàu sức chi thành lượt click rỗng.

### Mâu thuẫn 3 — Giám sát an toàn vận hành
- **Tension:** Hệ thống thiết kế giữ chỗ 15 phút và hoàn tiền linh hoạt `80%/50%` để trấn an khách đặt sớm (`10,18` ngày) — **nhưng thực tế `72` tài khoản hủy lặp đã chiếm `82,38%` tổng đơn hủy (`80,24%` tiền hoàn), và mật độ cảnh báo tăng `2,5 lần` vào tuần Tết & Vía Bà**.
- **Tại sao 1?** Vào dịp lễ phòng khan hiếm (`72–79%` công suất), cả người dùng thật lẫn tác nhân phá rối đều dồn thao tác vào cùng một khung ngày hẹp.
- **Tại sao 2?** Chính sách hoàn `80%` trước 72h và `PENDING_HOLD` 15 phút đang áp dụng đồng loạt, chưa phân tầng theo lịch sử hủy của từng tài khoản.
- **Tại sao 3 (Gốc rễ):** Trong bối cảnh **tâm lý sợ hết phòng (FOMO)** kết hợp **chi phí cơ hội bằng 0 khi hủy sớm**, chính sách thân thiện bị biến thành "quyền chọn miễn phí", đẩy rủi ro trống phòng giờ chót về phía Chủ nhà và Sàn.

---

## 3. Ba Insight chuẩn mẫu

1. **Insight 1 (Phễu chuyển đổi & Mùa vụ / Phân khu):**
   > **Khách du lịch theo nhóm/gia đình dùng điện thoại** muốn **chốt nhanh Homestay phù hợp tại An Giang (kể cả ngày thường)**, nhưng **rời bỏ ngay trước bước chọn phòng và chỉ dồn đặt vào dịp lễ**, vì **họ lo rủi ro chọn sai vị trí, phát sinh giá ẩn và thiếu chứng từ bảo đảm cho chuyến đi tự túc**.
   - *Dẫn chứng:* `63,70%` phiên từ Mobile; bước `homestay_view → select_room` rơi **`65,68%`** (`11.876 → 4.076` phiên); công suất ngày thường chỉ **`52,86%`** (Châu Đốc **`51,0%`**) so với Tết **`75,28%`** và Vía Bà Châu Đốc **`72,5%`**.

2. **Insight 2 (Chất lượng Traffic — không dùng SEM):**
   > **Khách tìm hiểu sâu qua YouTube, Blog và Email** muốn **lên trọn lịch trình ăn – chơi – trải nghiệm trước rồi mới chọn chỗ ở gần tuyến đường**, nhưng **thoát sớm ngay sau khi bấm link Email/KOC ẩm thực**, vì **trang đích và thời điểm tiếp cận đang đẩy họ vào màn hình đặt phòng trước khi giải quyết bài toán lịch trình**.
   - *Dẫn chứng:* YouTube & Email có AOV cao nhất sàn (**`1.854.957 đ`** và **`1.846.266 đ`**), nhưng `email_tour_upsell` có CR thấp nhất (**`3,99%`**) và `ANGIANG_FOODIE` chỉ đạt **`0,67%`** (`10 / 1.500` click), trong khi `BLOG_PHUOT_AG` (Blog lịch trình) tạo **`188` đơn (`343,9 triệu đ`)**.

3. **Insight 3 (Giám sát an toàn vận hành):**
   > **Nhóm người dùng đặt phòng mùa cao điểm và tác nhân phá rối** muốn **giữ lợi thế chọn phòng tốt nhất mà không chịu rủi ro tài chính**, nhưng **gây tắc nghẽn tồn kho ảo và quá tải vận hành cho Chủ nhà**, vì **cơ chế giữ chỗ 15 phút và hoàn tiền 80% đang áp dụng đồng loạt, chưa siết riêng nhóm tài khoản hủy lặp và thời điểm cao điểm lễ**.
   - *Dẫn chứng:* **`72` tài khoản** (≥ 2 đơn hủy) chiếm **`82,38%`** tổng đơn hủy (`201 / 244`) và **`80,24%`** tiền hoàn (`170,88 triệu đ`, `16` tài khoản hủy `4–6` lần); mật độ cảnh báo tăng **`2,5×`** vào tuần Tết (`4,44`/ngày) và Vía Bà (`4,43`/ngày), kèm **`95`** log `BOOKING_SPAM` và **`43 / 43`** giao dịch lỗi do sai chữ ký HMAC.

---

## 4. Chấm điểm đánh giá Insight (Thang 1–5)

| Insight | 1. Độ mới | 2. Bằng chứng | 3. Độ phổ biến | 4. Khả năng hành động | **Tổng điểm** |
|---|---:|---:|---:|---:|---:|
| **Insight 1** *(Rơi 65,68% trước `select_room` & ngày thường Châu Đốc/Tri Tôn)* | 4 | 5 | 5 | 5 | **19 / 20 ★ (Chọn triển khai)** |
| **Insight 3** *(72 tài khoản chiếm 82,38% hủy đơn & rủi ro tăng 2,5× mùa lễ)* | 5 | 5 | 4 | 4 | **18 / 20** |
| **Insight 2** *(Đứt mạch lịch trình ở Email & KOC ẩm thực YouTube)* | 4 | 4 | 4 | 5 | **17 / 20** |

**Lý do chọn Insight 1 (`19/20`):** Tác động trực tiếp lên tập khách hàng lớn nhất (`11.876` phiên xem Homestay + `117/181` ngày thường chiếm `64,6%` năm), có bằng chứng định lượng xuyên suốt từ phễu đến bản đồ 4 phân khu, và triển khai được ngay trên hệ thống hiện có để kéo đồng thời **tỷ lệ chuyển đổi** lẫn **RevPAR ngày thường**.

---

## 5. Kế hoạch hành động & Kiểm chứng nhanh (Quick Test)

### 2 hành động cụ thể gắn trực tiếp tính năng thật (không dùng SEM)
1. **Đưa "Bộ 3 cam kết minh bạch" lên ngay trên nút Chọn phòng tại `/homestays/[slug]` (ưu tiên màn hình Mobile):**
   - Ghim ngay dưới tên phòng: **(a)** khoảng cách km thật tới 3 điểm tham quan gần nhất từ bản đồ `/map`, **(b)** bảng giá từng đêm minh bạch (ngày thường `×1.00` vs cuối tuần/lễ) kèm huy hiệu **"Xuất Hợp đồng điện tử PDF có QR xác thực HMAC-SHA256 ngay sau PayOS"**, và **(c)** khối gợi ý mua kèm 1 trải nghiệm bản địa cùng phân khu (tận dụng biên **20%** bù chi phí Voucher).
2. **Kích cầu lấp phòng ngày thường (CN – T5) tại Châu Đốc & Tri Tôn bằng Blog SEO + Email/Voucher:**
   - Xuất bản bài **Blog cẩm nang (`/blog/[slug]`)** gắn sẵn thẻ Homestay Châu Đốc & Tri Tôn (*"Đi Châu Đốc / Tà Pạ ngày thường không chen chúc — tiết kiệm 30% chi phí"*), gắn link chiến dịch `utm_campaign=weekday_trust_test` và gửi **Email Automation** kèm mã **Voucher ngày thường** (trong trần `15%` tiền phòng như `CHAOHE80K`) cho tập khách cũ.

### Kiểm chứng nhanh (Quick Test 14 ngày) trực tiếp trên Admin BI Dashboard
- Mở `/admin` → **Thống kê & Hiệu suất**, lọc khoảng 14 ngày chạy thử, chọn phân khu `CHAU_DOC` / `TRI_TON` và kiểm tra bảng `utm_campaign = weekday_trust_test`:
  - **KPI 1:** Tỷ lệ qua bước `homestay_view → select_room` trên biểu đồ Phễu tăng từ **`34,32%` lên ≥ `40%`** (đặc biệt trên nhóm lọc **Mobile**).
  - **KPI 2:** Công suất **Ngày thường (`WEEKDAY`)** của Châu Đốc tăng từ **`51,0%` lên ≥ `56%`** và tỷ lệ đơn mua kèm trải nghiệm vượt **`40%`** (từ nền `35,89%`) trong khi **Doanh thu ròng Sàn** tăng dương.

### Câu chốt đưa lên Slide bảo vệ *(24 chữ — đúng chuẩn < 25 chữ)*
> **"Khách ngần ngại thiếu minh bạch nên rời trước bước chọn phòng: ghim bản đồ, hợp đồng QR và tung combo ngày thường để tăng chuyển đổi."**
