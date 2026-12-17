"""Trình sinh dữ liệu mô phỏng đầy đủ 23 bảng cho AnGiangStay (PostgreSQL 16).

Sử dụng trực tiếp bộ luật chuẩn trong business_rules.py (Đợt 1) để sinh:
- Danh mục nền An Giang: 04 phân khu, 12 điểm tham quan (tọa độ mô phỏng), 15 Homestay (40 phòng vật lý),
  15 trải nghiệm bản địa (tổng 55 sản phẩm/dịch vụ), 06 bài Blog SEO, 03 Voucher, 04 Affiliate.
- Giao dịch 02 quý (01/01/2026 – 30/06/2026, 181 ngày, is_demo = FALSE):
  ~2.220 đơn (1.850 COMPLETED, 250 CANCELLED, 120 EXPIRED), check_out <= 01/07/2026,
  0 trùng phòng (pass btree_gist & trigger V3), công suất phòng ~56%, 100% cân bằng Escrow 0đ.
- 20 đơn Demo tháng 12/2026 (is_demo = TRUE) tách biệt hoàn toàn khỏi BI Views.
- ~51.000+ tracking_events sinh ngược từ bookings + ~27.000 phiên không mua -> phễu 100-40-14-9-7%.
- 400 security_logs phân bổ đủ 5 loại cảnh báo an toàn.

Cách chạy:
    python data-seed/seed_data.py                     # Xuất SQL + summary JSON vào data-seed/output/
    python data-seed/seed_data.py --load-db           # Xuất SQL và nạp trực tiếp vào PostgreSQL
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import random
import subprocess
import sys
from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from pathlib import Path
from typing import Any

CURRENT_DIR = Path(__file__).resolve().parent
if str(CURRENT_DIR) not in sys.path:
    sys.path.insert(0, str(CURRENT_DIR))

from business_rules import (  # noqa: E402
    DEFAULT_EXPERIENCE_MARGIN_RATE,
    ExperienceItem,
    VN_TZ,
    Voucher,
    VoucherValidationError,
    assert_escrow_balanced,
    calculate_booking_quote,
    get_checkin_deadline,
    get_noshow_threshold,
    max_voucher_discount_for_room,
    round_vnd,
    settle_cancelled_booking,
    settle_completed_booking,
)

# ============================================================================
# 1. CẤU HÌNH MẶC ĐỊNH & HẰNG SỐ MÔ PHỎNG
# ============================================================================

RANDOM_SEED = 20260101
PERIOD_START = date(2026, 1, 1)
PERIOD_END = date(2026, 6, 30)  # 181 ngày (check_out tối đa 2026-07-01)
MAX_CHECKOUT = date(2026, 7, 1)
# Mốc thời gian tham chiếu cho 20 đơn Demo tháng 12/2026 (đảm bảo không có ngày tương lai bất hợp lý)
DEMO_REFERENCE_NOW = datetime(2026, 12, 12, 21, 30, 0, tzinfo=VN_TZ)

# Hash BCrypt chuẩn Spring Security 6.4.3 (strength=10) cho mật khẩu demo: "AnGiang@2026"
DEMO_PASSWORD_PLAIN = "AnGiang@2026"
DEMO_PASSWORD_BCRYPT = "$2a$10$z4xCiEK6j7S9lzwnh3q0KuW.ugmfp6TCKYI9JEA3ibc0CxTPyuHqi"

TARGET_COMPLETED = 1850
TARGET_CANCELLED = 250
TARGET_EXPIRED = 120
TARGET_DEMO_BOOKINGS = 20
TARGET_TOTAL_SESSIONS = 30000  # 30k -> 12k (40%) -> 4.2k (14%) -> 2.7k (9%) -> 2.1k (7%) = 51.000 events
TARGET_SECURITY_LOGS = 400


# ============================================================================
# 2. DỮ LIỆU DANH MỤC NỀN MÔ PHỎNG BỐI CẢNH DU LỊCH AN GIANG
#    Lưu ý: Tọa độ lat/lng của zones, attractions, homestays là tọa độ mô phỏng
#    theo địa bàn hành chính tỉnh An Giang nhằm phục vụ demo bản đồ & tìm kiếm
#    lân cận (không khẳng định là địa chỉ kinh doanh thực tế).
# ============================================================================

ZONES_DATA = [
    (1, "CHAU_DOC", "Châu Đốc — Núi Sam", Decimal("10.701000"), Decimal("105.118000")),
    (2, "TINH_BIEN", "Tịnh Biên — Rừng Tràm Trà Sư", Decimal("10.585000"), Decimal("105.035000")),
    (3, "TRI_TON", "Tri Tôn — Hồ Tà Pạ & Thất Sơn", Decimal("10.421000"), Decimal("104.996000")),
    (4, "LONG_XUYEN", "Long Xuyên — Cù Lao Ông Hổ", Decimal("10.386000"), Decimal("105.435000")),
]
ZONE_CODE_BY_ID = {z[0]: z[1] for z in ZONES_DATA}

ATTRACTIONS_DATA = [
    # Châu Đốc (3)
    (1, 1, "Miếu Bà Chúa Xứ Núi Sam", "Tâm linh", Decimal("10.680500"), Decimal("105.083700")),
    (2, 1, "Chùa Tây An Cổ Tự", "Tâm linh", Decimal("10.681200"), Decimal("105.084600")),
    (3, 1, "Làng Chăm Châu Giang", "Văn hóa", Decimal("10.713800"), Decimal("105.129200")),
    # Tịnh Biên (3)
    (4, 2, "Rừng Tràm Trà Sư", "Sinh thái", Decimal("10.577200"), Decimal("105.048800")),
    (5, 2, "Khu Du Lịch Núi Cấm (Thiên Cấm Sơn)", "Sinh thái", Decimal("10.495600"), Decimal("105.001400")),
    (6, 2, "Chợ Cửa Khẩu Tịnh Biên", "Văn hóa", Decimal("10.606200"), Decimal("104.948400")),
    # Tri Tôn (3)
    (7, 3, "Hồ Tà Pạ & Chùa Tà Pạ", "Sinh thái", Decimal("10.415800"), Decimal("104.993600")),
    (8, 3, "Cánh Đồng Thốt Nốt Tri Tôn", "Văn hóa", Decimal("10.431000"), Decimal("104.985200")),
    (9, 3, "Khu Di Tích Đồi Tức Dụp", "Lịch sử", Decimal("10.391400"), Decimal("104.950200")),
    # Long Xuyên (3)
    (10, 4, "Chợ Nổi Long Xuyên", "Văn hóa", Decimal("10.376500"), Decimal("105.442800")),
    (11, 4, "Khu Lưu Niệm Bác Tôn — Cù Lao Ông Hổ", "Lịch sử", Decimal("10.405200"), Decimal("105.448600")),
    (12, 4, "Bảo Tàng Tỉnh An Giang", "Văn hóa", Decimal("10.383400"), Decimal("105.437500")),
]

# 15 Homestay với tổng đúng 40 phòng (14 + 11 + 8 + 7 = 40); giá đơn vị VND/đêm.
# Giữ nguyên toàn bộ ID, zone_id, host_id, slug, tọa độ, base_price, max_guests & số phòng.
HOMESTAYS_SPEC = [
    # Châu Đốc (5 cơ sở lưu trú thực tế, 14 phòng)
    (
        1, 1, 2, "Victoria Núi Sam Lodge", "victoria-nui-sam-lodge-chau-doc",
        Decimal("10.678800"), Decimal("105.080900"),
        [
            ("Bungalow Đá Sườn Núi Hướng Đồng Lúa", 620000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Nước nóng lạnh, Ban công hướng đồng lúa, Hồ bơi vô cực", 2),
            ("Suite Gia Đình Sườn Núi Sam", 950000, 4, "Wi-Fi, Máy lạnh, 2 giường lớn, Sân hiên riêng hướng cánh đồng, Tủ lạnh mini, Hồ bơi ngoài trời", 1),
        ],
    ),
    (
        2, 1, 3, "FaMi Nguyễn Homestay", "fami-nguyen-homestay-chau-doc",
        Decimal("10.696400"), Decimal("105.107600"),
        [
            ("Phòng Đôi Sân Vườn Tân Lộ Kiều Lương", 550000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Sân vườn cây xanh, Bàn trà hiên nhà, Nước uống miễn phí", 2),
            ("Phòng Gia Đình 4 Khách", 880000, 4, "Wi-Fi, Máy lạnh, 2 giường đôi, Tủ lạnh mini, Khu vực sân vườn rộng, Bãi đỗ ô tô", 1),
        ],
    ),
    (
        3, 1, 4, "Homestay Khoa Châu Đốc", "homestay-khoa-chau-doc",
        Decimal("10.708900"), Decimal("105.123400"),
        [
            ("Phòng Đôi Trung Tâm Nguyễn Văn Thoại", 580000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Nước nóng lạnh, Gần chợ Châu Đốc & bến sông", 2),
            ("Phòng Ban Công 3 Khách", 820000, 3, "Wi-Fi, Máy lạnh, 1 giường đôi & 1 giường đơn, Ban công thoáng mát, Máy sấy tóc, Ấm siêu tốc", 1),
        ],
    ),
    (
        4, 1, 5, "Shelter Homestay Châu Đốc", "shelter-homestay-chau-doc",
        Decimal("10.702300"), Decimal("105.115800"),
        [
            ("Phòng Mộc Tiêu Chuẩn Trương Định", 520000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Nước nóng lạnh, Không gian ấm cúng, Bãi giữ xe", 2),
            ("Căn Gia Đình Nguyên Tầng 6 Khách", 1250000, 6, "Wi-Fi, Máy lạnh, 3 giường đôi, Phòng sinh hoạt chung, Bếp đầy đủ dụng cụ, Bãi đỗ ô tô", 1),
        ],
    ),
    (
        5, 1, 6, "Thoại Châu Homestay Núi Sam", "thoai-chau-homestay-nui-sam",
        Decimal("10.688500"), Decimal("105.098200"),
        [
            ("Phòng Đôi Tiêu Chuẩn Hoàng Diệu", 600000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Nước nóng lạnh, Máy sấy tóc, Bãi giữ xe máy", 1),
            ("Phòng Gia Đình 2 Giường Đôi", 920000, 4, "Wi-Fi, Máy lạnh, 2 giường đôi, Tủ lạnh mini, Thuận tiện viếng Miếu Bà Núi Sam, Bãi đỗ xe", 1),
        ],
    ),
    # Tịnh Biên (4 cơ sở lưu trú thực tế, 11 phòng)
    (
        6, 2, 7, "Hương Tràm Homestay Trà Sư", "huong-tram-homestay-tra-su",
        Decimal("10.579400"), Decimal("105.045600"),
        [
            ("Phòng Đôi Sân Vườn Sát Cổng Trà Sư", 650000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Hiên nhìn ra vườn cây, Xe đạp dạo đồng quê", 2),
            ("Nhà Vườn Gia Đình 4 Khách", 980000, 4, "Wi-Fi, Máy lạnh, 2 giường đôi, Hiên rộng thoáng mát, Bàn trà ngoài trời, Bãi đỗ xe", 1),
        ],
    ),
    (
        7, 2, 8, "Nhà Của Mây Homestay Núi Cấm", "nha-cua-may-homestay-nui-cam",
        Decimal("10.498200"), Decimal("105.004600"),
        [
            ("Bungalow Gỗ Săn Mây Ấp Thiên Tuế", 680000, 2, "Wi-Fi, Chăn ấm trên núi, Nước nóng lạnh, Sân hiên ngắm mây & thung lũng, Ấm siêu tốc", 2),
            ("Nhà Gỗ Gia Đình Hướng Thung Lũng", 1050000, 4, "Wi-Fi, 2 giường đôi, Sân gỗ săn mây buổi sớm, Khu vực nướng BBQ & lửa trại buổi tối", 1),
        ],
    ),
    (
        8, 2, 9, "Phú Sĩ Homestay Núi Cấm", "phu-si-homestay-nui-cam",
        Decimal("10.501500"), Decimal("105.007900"),
        [
            ("Phòng Đôi Đường Ba Lưới Núi Cấm", 480000, 2, "Wi-Fi, Nước nóng lạnh, Phòng tắm riêng, Khí hậu núi mát mẻ, Gần hồ Thủy Liêm", 2),
            ("Phòng Gia Đình 4 Khách Hướng Núi", 760000, 4, "Wi-Fi, 2 giường đôi, Ban công thoáng gió trên Núi Cấm, Nước nóng lạnh, Bếp dùng chung", 1),
        ],
    ),
    (
        9, 2, 10, "Thiên Cấm Sơn Camping & Homestay", "thien-cam-son-camping-homestay",
        Decimal("10.494100"), Decimal("105.002800"),
        [
            ("Cabin Gỗ Đôi Trên Đồi Thiên Tuế", 500000, 2, "Wi-Fi, Chăn bông giữ ấm, Phòng tắm riêng, Nước nóng lạnh, Sân ngắm hoàng hôn Bảy Núi", 1),
            ("Bungalow Gia Đình & Sân BBQ Ngoài Trời", 800000, 4, "Wi-Fi, 2 giường lớn, Sân lửa trại & tiệc nướng BBQ trên Núi Cấm, Bãi đỗ xe", 1),
        ],
    ),
    # Tri Tôn (3 cơ sở lưu trú thực tế, 8 phòng)
    (
        10, 3, 11, "Tuyết Anh Homestay Tri Tôn", "tuyet-anh-homestay-tri-ton",
        Decimal("10.417600"), Decimal("104.996800"),
        [
            ("Phòng Đôi Sân Vườn Cà Phê Trung Tâm", 560000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Quán cà phê sân vườn phía trước, Gần đồi & hồ Tà Pạ", 2),
            ("Phòng Gia Đình 4 Khách", 860000, 4, "Wi-Fi, Máy lạnh, 2 giường đôi, Ban công rộng, Tủ lạnh mini, Bãi đỗ ô tô rộng rãi", 1),
        ],
    ),
    (
        11, 3, 12, "Windy Hill Homestay Núi Tô", "windy-hill-homestay-tri-ton",
        Decimal("10.425800"), Decimal("104.988500"),
        [
            ("Cabin Gỗ Sườn Đồi Tô Hạ", 520000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Hiên gỗ ngắm toàn cảnh thị trấn Tri Tôn về đêm", 2),
            ("Bungalow Sân Đồi 4 Khách", 790000, 4, "Wi-Fi, Máy lạnh, 2 giường đôi, Sân hiên lộng gió, Khu nướng BBQ ngoài trời, Bàn trà sân đồi", 1),
        ],
    ),
    (
        12, 3, 13, "Th'Nốt Homestay Tri Tôn", "thnot-homestay-tri-ton",
        Decimal("10.409200"), Decimal("104.976500"),
        [
            ("Phòng Nhà Sàn Gỗ Giữa Đồng Thốt Nốt", 460000, 2, "Wi-Fi, Máy lạnh, Kiến trúc nhà sàn Khmer truyền thống, Phòng tắm riêng, Hiên ngắm đồng thốt nốt", 1),
            ("Nhà Gỗ Sân Vườn 4 Khách Xã An Tức", 740000, 4, "Wi-Fi, Máy lạnh, 2 giường đôi, Không gian rợp bóng thốt nốt, Bãi đỗ xe máy & ô tô", 1),
        ],
    ),
    # Long Xuyên (3 cơ sở lưu trú thực tế, 7 phòng)
    (
        13, 4, 14, "Trần Trung Nghĩa Homestay Cù Lao Ông Hổ", "tran-trung-nghia-homestay-cu-lao-ong-ho",
        Decimal("10.404100"), Decimal("105.447200"),
        [
            ("Phòng Đôi Miệt Vườn Mỹ Hòa Hưng", 480000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Vườn cây ăn trái Cù Lao Ông Hổ, Xe đạp tham quan cù lao", 2),
            ("Nhà Vườn Gia Đình 4 Khách", 780000, 4, "Wi-Fi, Máy lạnh, 2 giường đôi, Không gian nhà vườn miền Tây gần Khu lưu niệm Bác Tôn, Bếp chung", 1),
        ],
    ),
    (
        14, 4, 15, "Mộc Homestay Marina Long Xuyên", "moc-homestay-marina-long-xuyen",
        Decimal("10.384600"), Decimal("105.439800"),
        [
            ("Studio Đôi Hướng Sông Hậu", 450000, 2, "Wi-Fi tốc độ cao, Máy lạnh, Phòng tắm riêng, Bếp mini, Ban công nhìn toàn cảnh sông Hậu", 1),
            ("Căn Hộ Marina 2 Phòng Ngủ Hướng Sông", 720000, 3, "Wi-Fi tốc độ cao, Máy lạnh, 2 phòng ngủ, Phòng khách & bếp riêng, View sông Hậu & thành phố", 1),
        ],
    ),
    (
        15, 4, 16, "Lá Homestay Long Xuyên", "la-homestay-long-xuyen",
        Decimal("10.373800"), Decimal("105.434200"),
        [
            ("Phòng Đôi Khu Đô Thị Tây Sông Hậu", 500000, 2, "Wi-Fi tốc độ cao, Máy lạnh, Bàn làm việc, Tủ lạnh mini, Phòng tắm riêng, Máy sấy tóc", 1),
            ("Bungalow Sân Vườn 4 Khách Mỹ Phước", 840000, 4, "Wi-Fi tốc độ cao, Máy lạnh, 2 phòng ngủ riêng, Khu bếp sạch sẽ, Sân yên tĩnh, Bãi đỗ ô tô", 1),
        ],
    ),
]

EXPERIENCES_DATA = [
    # Châu Đốc (4)
    (1, 1, "Tham quan làng Chăm Châu Giang & tìm hiểu nghề dệt thổ cẩm (nửa ngày)", Decimal("280000"), "HTX Văn Hóa Chăm Châu Giang", Decimal("0.20")),
    (2, 1, "Dạo bộ cụm di tích chân Núi Sam & khám phá ẩm thực đêm Châu Đốc", Decimal("320000"), "AnGiang Heritage Guide", Decimal("0.20")),
    (3, 1, "Đi thuyền ngắm hoàng hôn ngã ba sông Châu Đốc & thăm làng bè cá", Decimal("350000"), "Hợp Tác Xã Thuyền Du Lịch Châu Đốc", Decimal("0.20")),
    (4, 1, "Lớp học nấu bún cá Châu Đốc & pha chế mắm thái cùng đầu bếp địa phương", Decimal("260000"), "Bếp Quê Cô Ba Châu Đốc", Decimal("0.20")),
    # Tịnh Biên (4)
    (5, 2, "Đi xuồng ba lá & tham quan cầu tre xuyên Rừng Tràm Trà Sư", Decimal("250000"), "Đội Xuồng Sinh Thái Trà Sư", Decimal("0.20")),
    (6, 2, "Trải nghiệm cáp treo & đi bộ khám phá đỉnh Thiên Cấm Sơn (Núi Cấm)", Decimal("450000"), "Dịch Vụ Hướng Dẫn Thất Sơn", Decimal("0.20")),
    (7, 2, "Tham quan nghề lấy nước & nấu đường thốt nốt thủ công tại Tịnh Biên", Decimal("220000"), "Hộ Nghề Đường Thốt Nốt Văn Giáo", Decimal("0.20")),
    (8, 2, "Dạo chợ biên giới Tịnh Biên & thưởng thức đặc sản vùng Bảy Núi", Decimal("300000"), "Tịnh Biên Local Tours", Decimal("0.20")),
    # Tri Tôn (4)
    (9, 3, "Ngắm chiều hồ Tà Pạ & dạo cánh đồng thốt nốt Tri Tôn", Decimal("240000"), "Nhóm Dẫn Đường Bản Địa Tri Tôn", Decimal("0.20")),
    (10, 3, "Thưởng thức gà đốt lá chúc Ô Thum & tìm hiểu văn hóa Khmer địa phương", Decimal("380000"), "Quán Vườn Ẩm Thực Ô Thum", Decimal("0.20")),
    (11, 3, "Đạp xe đường làng qua đồng lúa Tri Tôn & ghé thăm chùa Khmer cổ", Decimal("210000"), "Bảy Núi Eco Bike", Decimal("0.20")),
    (12, 3, "Tham quan khu di tích lịch sử Đồi Tức Dụp có thuyết minh viên", Decimal("270000"), "Tổ Thuyết Minh Đồi Tức Dụp", Decimal("0.20")),
    # Long Xuyên (3)
    (13, 4, "Đi ghe buổi sáng khám phá chợ nổi Long Xuyên & ăn sáng trên sông", Decimal("290000"), "Ghe Du Lịch Sông Hậu Long Xuyên", Decimal("0.20")),
    (14, 4, "Đạp xe quanh Cù Lao Ông Hổ & tham quan nhà vườn cây ăn trái", Decimal("200000"), "HTX Nông Nghiệp Mỹ Hòa Hưng", Decimal("0.20")),
    (15, 4, "Khám phá ẩm thực tối Long Xuyên: cơm tấm, bánh bò thốt nốt & chè quê", Decimal("230000"), "Long Xuyên Local Food Walk", Decimal("0.20")),
]

# 03 Mã Voucher chuẩn (áp dụng cùng quy tắc trần <= 15% tiền phòng trong business_rules.py):
#   - ANGIANG10 : Giảm 10% tiền phòng (tối đa 15% tiền phòng), đơn tối thiểu 800.000đ, hạn 2026.
#   - VIABA15   : Giảm 15% tiền phòng (đúng trần bảo vệ Sàn 15%), đơn tối thiểu 1.200.000đ, hạn 2026.
#   - CHAOHE80K : Giảm cố định 80.000đ (chỉ áp khi 80.000đ <= 15% tiền phòng), đơn tối thiểu 600.000đ.
VOUCHERS_SPEC = [
    (1, "ANGIANG10", "PERCENT", Decimal("10.00"), Decimal("800000.00"), 2000,
     datetime(2025, 1, 1, 0, 0, 0, tzinfo=VN_TZ), datetime(2027, 12, 31, 23, 59, 59, tzinfo=VN_TZ)),
    (2, "VIABA15", "PERCENT", Decimal("15.00"), Decimal("1200000.00"), 2000,
     datetime(2025, 1, 1, 0, 0, 0, tzinfo=VN_TZ), datetime(2027, 12, 31, 23, 59, 59, tzinfo=VN_TZ)),
    (3, "CHAOHE80K", "FIXED", Decimal("80000.00"), Decimal("600000.00"), 2000,
     datetime(2025, 1, 1, 0, 0, 0, tzinfo=VN_TZ), datetime(2027, 12, 31, 23, 59, 59, tzinfo=VN_TZ)),
]

# 06 Bài Blog SEO (giữ nguyên ID, slug, view_count & 22 liên kết homestay; nội dung tự nhiên, không nhồi từ khóa)
BLOG_POSTS_SPEC = [
    (
        1, 1, "cam-nang-le-hoi-via-ba-chua-xu-nui-sam-chau-doc-2026",
        "Về Châu Đốc mùa lễ hội Vía Bà: Hành trình tâm linh và khám phá miền Tây",
        "Chia sẻ kinh nghiệm đi lễ Vía Bà Núi Sam mùa cao điểm, gợi ý cách kết hợp tham quan Làng Chăm Châu Giang và lưu ý đặt phòng sớm.",
        "Mùa Vía Bà Chúa Xứ Núi Sam vào dịp tháng 4 âm lịch hằng năm thu hút đông đảo du khách thập phương về Châu Đốc. Để chuyến đi nhẹ nhàng hơn, bạn nên đi lễ vào buổi sáng sớm hoặc chiều muộn để tránh nắng gắt, kết hợp ghé chùa Tây An và sang phà thăm Làng Chăm Châu Giang thưởng thức các món ăn truyền thống. Vào tuần cao điểm lễ hội, lượng phòng quanh khu vực Núi Sam thường kín sớm và áp dụng giá mùa lễ nên đặt trước 2–3 tuần sẽ giúp bạn chủ động chỗ nghỉ và chi phí.",
        4820, [1, 2, 3, 5],
    ),
    (
        2, 1, "kinh-nghiem-di-rung-tram-tra-su-tinh-bien-tu-a-den-z",
        "Trà Sư mùa xanh: Du ngoạn rừng tràm và khám phá vẻ đẹp Tịnh Biên",
        "Trải nghiệm ngồi xuồng len lỏi dưới tán tràm xanh ở Trà Sư, kết hợp ghé Núi Cấm, thưởng thức đường thốt nốt và nghỉ đêm tại Tịnh Biên.",
        "Rừng Tràm Trà Sư là điểm dừng chân dễ chịu cho những ai muốn tạm rời phố thị để hít thở không khí mát lành của hệ sinh thái ngập nước miền Tây. Ngồi xuồng ba lá qua những mảng bèo xanh, đi bộ trên cầu tre và ngắm các loài chim nước vào buổi sáng sớm mang lại cảm giác rất thư thái. Nếu có thêm thời gian ở Tịnh Biên, bạn có thể kết hợp lên Núi Cấm tận hưởng khí hậu mát mẻ buổi chiều và ghé các hộ làm đường thốt nốt địa phương mua quà mang về.",
        4190, [6, 7, 8, 9],
    ),
    (
        3, 1, "check-in-ho-ta-pa-canh-dong-thot-not-tri-ton-an-giang",
        "Tri Tôn – Miền đất của hồ Tà Pạ, hàng thốt nốt và hương vị Bảy Núi",
        "Gợi ý trải nghiệm thực tế tại Tri Tôn: ngắm bình minh đồng lúa, dạo hồ Tà Pạ, thăm chùa Khmer cổ và thưởng thức ẩm thực vùng Bảy Núi.",
        "Tri Tôn mang một vẻ đẹp rất riêng của vùng Bảy Núi với những cánh đồng lúa trải dài xen lẫn hàng cây thốt nốt cao vút. Buổi sáng là thời điểm thích hợp để lên đồi Tà Pạ ngắm toàn cảnh đồng ruộng và mặt hồ nước trong xanh, buổi trưa có thể ghé khu vực Ô Thum thưởng thức món gà đốt lá chúc thơm lừng. Chiều muộn, đạp xe dọc các con đường làng yên ả và ghé thăm những ngôi chùa Khmer cổ kính sẽ giúp bạn cảm nhận trọn vẹn nhịp sống chậm rãi nơi đây.",
        3750, [10, 11, 12],
    ),
    (
        4, 1, "cho-noi-long-xuyen-va-cu-lao-ong-ho-net-dep-song-nuoc",
        "Long Xuyên – Chạm nhịp sông nước, tìm về miền quê Cù Lao Ông Hổ",
        "Cảm nhận nét sinh hoạt mộc mạc của thương hồ trên sông Hậu buổi sớm và không gian miệt vườn yên bình tại Cù Lao Ông Hổ.",
        "Chợ nổi Long Xuyên giữ được nhịp sống chân chất của người dân miền sông nước, nơi ghe xuồng trao đổi nông sản từ tờ mờ sáng. Ngồi trên ghe thưởng thức tô hủ tiếu nóng và ly cà phê sữa đá giữa sông Hậu là trải nghiệm rất đáng thử khi đến trung tâm tỉnh. Sau khi rời chợ nổi, chỉ cần qua một chuyến phà ngắn sang Cù Lao Ông Hổ, bạn sẽ bắt gặp những con đường rợp bóng vườn cây ăn trái, không gian thoáng đãng và khu lưu niệm Chủ tịch Tôn Đức Thắng yên bình.",
        3120, [13, 14, 15],
    ),
    (
        5, 1, "lich-trinh-du-lich-an-giang-3-ngay-2-dem-tu-tuc",
        "Khám phá An Giang 3 ngày 2 đêm: Một hành trình, trọn miền Bảy Núi",
        "Gợi ý tuyến đường nối liền Long Xuyên – Tri Tôn – Tịnh Biên – Châu Đốc trong 3N2Đ kèm phân bổ thời gian và dự trù chi phí hợp lý.",
        "Tuyến đi thuận tiện nhất cho chuyến 3 ngày 2 đêm là xuất phát từ Long Xuyên (Ngày 1: chợ nổi buổi sáng, Cù Lao Ông Hổ buổi trưa rồi di chuyển về Tri Tôn nghỉ đêm), sang Ngày 2 khám phá hồ Tà Pạ, ăn trưa Ô Thum rồi chạy qua Tịnh Biên đi Rừng Tràm Trà Sư và nghỉ tại vùng Bảy Núi, Ngày 3 di chuyển lên Châu Đốc viếng Núi Sam, thăm Làng Chăm Châu Giang trước khi quay về. Với nhóm 2–4 người, chi phí lưu trú homestay dao động khoảng 450.000–980.000 VNĐ/đêm, cộng thêm chi phí ăn uống và 1–2 trải nghiệm bản địa (200.000–380.000 VNĐ/người) thì tổng ngân sách cả chuyến khá dễ cân đối.",
        5340, [1, 6, 10, 13],
    ),
    (
        6, 1, "top-homestay-an-giang-view-dep-cho-gia-dinh-va-nhom-ban",
        "Ở đâu khi đến An Giang? Gợi ý homestay cho cặp đôi, gia đình và nhóm bạn",
        "So sánh nhanh các dòng phòng homestay tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên theo tiện nghi, sức chứa, khung giá và khu vực.",
        "Tùy vào lịch trình và số lượng thành viên, bạn có thể chọn kiểu lưu trú phù hợp tại từng khu vực ở An Giang. Các cặp đôi hoặc người đi công tác thường ưu tiên phòng đôi tiêu chuẩn hoặc studio trung tâm Long Xuyên (450.000–620.000 VNĐ/đêm) với Wi-Fi ổn định và bàn làm việc. Gia đình 3–4 người sẽ thoải mái hơn với bungalow sân vườn hoặc nhà gỗ 2 giường đôi tại Trà Sư, Núi Cấm hay Tà Pạ (740.000–1.050.000 VNĐ/đêm) có bếp mini và khoảng sân sinh hoạt chung. Nếu đi theo nhóm 5–6 người tại Châu Đốc, villa nguyên căn 3 phòng ngủ (1.250.000 VNĐ/đêm) có sân BBQ riêng giúp tối ưu chi phí bình quân mỗi người.",
        4510, [4, 7, 11, 15],
    ),
]

HOST_NAMES = [
    "Nguyễn Văn Minh", "Trần Thị Ngọc Lan", "Lê Hoàng Phúc", "Phạm Thị Thu Hà", "Huỳnh Quốc Bảo",
    "Võ Thị Kim Anh", "Đặng Thành Nam", "Bùi Thị Mỹ Duyên", "Đỗ Minh Tuấn", "Ngô Thị Thanh Thảo",
    "Châu Văn Sang", "Dương Thị Hồng Nhung", "Lý Gia Huy", "Phan Thanh Tùng", "Tô Thị Bích Trâm",
]

LAST_NAMES = ["Nguyễn", "Trần", "Lê", "Phạm", "Huỳnh", "Hoàng", "Phan", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý"]
MIDDLE_NAMES = ["Văn", "Thị", "Minh", "Hoàng", "Ngọc", "Thanh", "Quốc", "Anh", "Gia", "Thu", "Hữu", "Kim", "Bảo", "Phương"]
FIRST_NAMES = ["An", "Bình", "Châu", "Dũng", "Duyên", "Giang", "Hà", "Hải", "Hân", "Hiếu", "Hòa", "Hùng", "Huy", "Khánh", "Khoa", "Lan", "Linh", "Long", "Mai", "My", "Nam", "Nga", "Ngân", "Nhân", "Nhi", "Phong", "Phúc", "Phương", "Quân", "Quỳnh", "Sơn", "Tâm", "Tân", "Thảo", "Thịnh", "Thư", "Trang", "Trí", "Trung", "Tú", "Tuấn", "Uyên", "Vân", "Việt", "Vy", "Yến"]

# Kho nhận xét tự nhiên theo đúng văn phong khách du lịch Việt Nam (đủ 5 mức sao 1–5)
REVIEW_COMMENTS_BY_RATING: dict[int, list[str]] = {
    5: [
        "Phòng sạch sẽ, không gian nhiều cây xanh và rất yên tĩnh. Sáng ngồi ngoài hiên uống cà phê nhìn ra vườn cảm giác thư giãn hẳn sau những ngày làm việc.",
        "Gia đình mình chọn phòng gần khu Núi Sam để tiện đi lễ. Vị trí khá thuận lợi, chủ nhà còn hướng dẫn đường đi và gợi ý thời điểm tham quan để tránh đông.",
        "Ấn tượng nhất là không gian nhà gỗ, thiết kế mộc mạc nhưng đầy đủ tiện nghi. Buổi tối nghe tiếng côn trùng ngoài vườn rất có cảm giác nghỉ dưỡng miền quê.",
        "Ở đây hai đêm để khám phá Trà Sư và Núi Cấm. Không khí trong lành, phòng thoáng, chủ nhà thân thiện và tư vấn lịch trình địa phương rất nhiệt tình.",
        "View đồng lúa buổi sáng đẹp hơn mình nghĩ, đặc biệt lúc có nắng nhẹ và những hàng thốt nốt phía xa. Rất thích hợp cho ai muốn tìm nơi nghỉ ngơi tránh xa thành phố.",
        "Nhóm mình đi 5 người, đặt nguyên căn khá thoải mái. Có sân rộng để ngồi trò chuyện buổi tối, khu vực sinh hoạt chung sạch sẽ và được chuẩn bị đầy đủ.",
        "Một trải nghiệm rất đáng nhớ ở vùng Bảy Núi. Chủ nhà giới thiệu cho tụi mình món gà đốt lá chúc ở Ô Thum, ăn ngon và giá cả hợp lý.",
        "Phòng có ban công nhìn ra vườn, sáng sớm nghe tiếng chim rất dễ chịu. Giường ngủ êm, chăn ga sạch và nhà vệ sinh được vệ sinh kỹ.",
        "Đi Châu Đốc đúng dịp cuối tuần, chỗ nghỉ có vị trí thuận tiện để di chuyển đến các điểm tham quan. Thủ tục nhận phòng nhanh, giá được thông báo rõ ràng từ đầu.",
        "Không gian miệt vườn đúng như mong đợi, có nhiều cây ăn trái và lối đi thoáng mát. Cả nhà mình thích nhất là buổi sáng đi dạo quanh khu vườn.",
        "Mình rất thích trải nghiệm ngồi uống nước bên bờ sông, không gian thoáng và có gió tự nhiên. Phòng sạch, nhân viên hỗ trợ nhanh khi cần thêm đồ dùng.",
        "Phòng tuy thiết kế đơn giản nhưng rất chỉn chu. Wi-Fi ổn định, có bàn làm việc nên mình vừa nghỉ dưỡng vừa xử lý được công việc online.",
        "Vị trí thuận tiện để đi chợ nổi Long Xuyên vào sáng sớm. Chủ nhà còn gợi ý giờ xuất phát và quán ăn địa phương, giúp chuyến đi của mình dễ dàng hơn nhiều.",
        "Cả gia đình có người lớn tuổi và trẻ nhỏ nên ưu tiên nơi yên tĩnh. Phòng tầng trệt thuận tiện đi lại, sân vườn rộng và không gian rất dễ chịu.",
        "Mình thích nhất phong cách thiết kế gần gũi thiên nhiên, nhiều góc chụp hình đẹp nhưng không bị cảm giác trang trí quá cầu kỳ. Sẽ quay lại nếu có dịp đến An Giang.",
        "Đặt phòng qua website khá thuận tiện, thông tin giá và tiện nghi rõ ràng. Khi đến nơi phòng đã được chuẩn bị sẵn, không phải chờ đợi lâu.",
    ],
    4: [
        "Phòng sạch, vị trí thuận tiện để đi Núi Sam. Cuối tuần có khá đông khách nên khu vực sinh hoạt chung hơi ồn, còn lại mọi thứ đều ổn.",
        "Không gian vườn đẹp, nhiều cây xanh và thoáng mát. Tuy nhiên buổi tối có khá nhiều muỗi ngoài sân, nên chuẩn bị thêm thuốc chống côn trùng.",
        "Mình thích căn phòng nhìn ra cánh đồng, sáng thức dậy có thể ngắm cảnh rất đẹp. Đường vào hơi nhỏ nhưng xe máy di chuyển bình thường.",
        "Chủ nhà thân thiện, tư vấn các địa điểm ăn uống khá đúng nhu cầu. Phòng tắm hơi nhỏ nhưng sạch sẽ và có nước nóng đầy đủ.",
        "Ở hai đêm để tham quan Trà Sư, vị trí khá phù hợp với lịch trình. Điểm trừ là buổi tối khu vực xung quanh ít hàng quán mở cửa.",
        "Nhà gỗ được trang trí đẹp, nội thất sạch sẽ và có cảm giác ấm cúng. Cách âm chưa tốt lắm nên đôi lúc nghe tiếng khách ở phòng bên cạnh.",
        "Nhóm mình đi đông nên chọn villa nguyên căn, không gian sinh hoạt rộng và có sân BBQ. Cần đặt trước khu vực nướng nếu đi vào cuối tuần.",
        "Phòng đúng như hình ảnh giới thiệu, giường ngủ thoải mái. Tuy nhiên Wi-Fi buổi tối hơi chậm khi nhiều khách cùng sử dụng.",
        "Vị trí gần khu dân cư nên khá dễ tìm quán ăn và mua đồ cần thiết. Phòng sạch nhưng bãi đậu ô tô hơi hạn chế nếu có nhiều đoàn cùng đến.",
        "Không khí vùng quê rất dễ chịu, buổi sáng có thể đạp xe quanh những con đường nhỏ. Tuy nhiên phòng hơi ít ổ cắm điện so với nhu cầu của nhóm mình.",
        "Nhận phòng nhanh, chủ nhà hỗ trợ nhiệt tình. Dịp lễ khách đông nên bữa sáng phục vụ hơi chậm, nhưng chất lượng món ăn khá ổn.",
        "Trải nghiệm nhìn chung tốt, giá phù hợp với tiện nghi. Mong chỗ nghỉ bổ sung thêm móc treo quần áo và đèn ở khu vực ban công.",
    ],
    3: [
        "Phòng đáp ứng được nhu cầu nghỉ qua đêm, vị trí tương đối thuận tiện. Tuy nhiên nội thất hơi cũ và chưa tạo được cảm giác nghỉ dưỡng như mong đợi.",
        "Mình chọn nơi này để tiện đi tham quan Núi Sam. Khoảng cách di chuyển ổn nhưng vào giờ cao điểm hơi đông xe, phòng ở mức trung bình.",
        "Cảnh quan bên ngoài khá đẹp, đặc biệt là khu vực nhìn ra đồng lúa. Phòng hơi nhỏ và thiếu không gian để hành lý nếu đi nhóm đông.",
        "Ở gần khu vực Trà Sư nên thuận tiện cho lịch trình buổi sáng. Tuy nhiên xung quanh có nhiều côn trùng, cần chú ý đóng cửa phòng vào buổi tối.",
        "Chủ nhà hỗ trợ tốt nhưng thời gian phản hồi tin nhắn đôi lúc hơi chậm. Phòng sạch ở mức cơ bản, tiện nghi đủ dùng cho chuyến đi ngắn ngày.",
        "Không gian khá yên tĩnh nhưng vị trí hơi xa trung tâm ăn uống. Nếu không có phương tiện cá nhân thì việc di chuyển sẽ chưa được thuận tiện.",
        "Phòng có cửa sổ nhìn ra vườn nhưng ánh sáng tự nhiên hơi ít. Nhà vệ sinh sử dụng ổn, chỉ có hệ thống thoát nước hơi chậm.",
        "Giá phòng tương đối phù hợp vào ngày thường. Tuy nhiên dịp cuối tuần tăng khá nhiều nên mình nghĩ cần cân nhắc nếu ngân sách hạn chế.",
    ],
    2: [
        "Mình đến đúng giờ nhận phòng nhưng vẫn phải chờ khá lâu mới được sắp xếp. Phòng sau khi nhận còn một số khu vực chưa được vệ sinh kỹ.",
        "Phòng có vị trí đẹp nhưng cách âm chưa tốt, buổi tối nghe rõ tiếng nói chuyện ở khu vực sinh hoạt chung. Gia đình có trẻ nhỏ nên nghỉ ngơi hơi bất tiện.",
        "Máy lạnh hoạt động không ổn định, phòng khá nóng vào buổi trưa. Đã báo chủ nhà nhưng việc xử lý chưa được nhanh chóng.",
        "Không gian sân vườn có nhiều muỗi, cửa phòng cũng chưa kín nên buổi tối xuất hiện khá nhiều côn trùng bên trong.",
        "Thông tin tiện nghi trên trang đặt phòng chưa khớp hoàn toàn với thực tế. Một số vật dụng được giới thiệu nhưng khi đến nơi phải hỏi thêm mới được cung cấp.",
        "Vị trí khá xa các quán ăn và cửa hàng tiện lợi. Phòng ở mức tạm được nhưng giá cuối tuần chưa tương xứng với chất lượng dịch vụ.",
    ],
    1: [
        "Trải nghiệm nhận phòng rất thất vọng. Phòng chưa được dọn dẹp kỹ, ga giường có vết bẩn và nhà vệ sinh còn mùi khó chịu. Mình đã phản ánh nhưng chưa được xử lý thỏa đáng.",
        "Gia đình mình đặt phòng trước nhưng khi đến nơi lại được thông báo hết phòng đúng loại đã chọn. Việc sắp xếp phòng thay thế không phù hợp với nhu cầu ban đầu.",
        "Buổi tối khu vực sinh hoạt chung có tiếng nhạc lớn kéo dài, ảnh hưởng nghiêm trọng đến việc nghỉ ngơi. Đã liên hệ nhờ hỗ trợ nhưng tình trạng không được cải thiện.",
        "Thông tin giá và phụ phí khi nhận phòng không rõ ràng như lúc đặt. Quá trình giải quyết khiếu nại mất nhiều thời gian và khiến chuyến đi của cả nhóm bị ảnh hưởng.",
    ],
}

# Ánh xạ từ khóa địa danh để đảm bảo review nhắc địa điểm nào chỉ gắn đúng homestay phân khu đó
_REVIEW_ZONE_KEYWORDS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("CHAU_DOC", ("Núi Sam", "Châu Đốc")),
    ("TINH_BIEN", ("Trà Sư", "Núi Cấm")),
    ("TRI_TON", ("Ô Thum", "thốt nốt", "đồng lúa", "cánh đồng")),
    ("LONG_XUYEN", ("chợ nổi Long Xuyên",)),
)


def pick_review_comment(review_rng: random.Random, rating: int, zone_code: str) -> str:
    """Chọn nhận xét theo đúng số sao và nhất quán địa danh với zone_code của homestay."""
    candidates: list[str] = []
    for text in REVIEW_COMMENTS_BY_RATING[rating]:
        matched_zone = None
        for z_code, keywords in _REVIEW_ZONE_KEYWORDS:
            if any(kw in text for kw in keywords):
                matched_zone = z_code
                break
        if matched_zone is None or matched_zone == zone_code:
            candidates.append(text)
    return review_rng.choice(candidates or REVIEW_COMMENTS_BY_RATING[rating])

UTM_CHOICES = [
    ("organic_seo", "seo_an_giang_2026", 0.38),
    ("facebook", "fb_via_ba_tet_2026", 0.22),
    ("tiktok", "tt_review_that_son", 0.16),
    ("direct", "none", 0.15),
    ("youtube", "yt_vlog_mien_tay", 0.05),
    ("email", "email_tour_upsell", 0.04),
]

DEVICE_CHOICES = [
    ("MOBILE", 0.64),
    ("DESKTOP", 0.29),
    ("TABLET", 0.07),
]

FUNNEL_STEPS = [
    "page_view",
    "homestay_view",
    "select_room",
    "start_checkout",
    "booking_confirmed",
]


# ============================================================================
# 3. HÀM HỖ TRỢ MÙA VỤ & SINH LỊCH KHÔNG TRÙNG PHÒNG
# ============================================================================

def weighted_choice(rng: random.Random, items: list[tuple[Any, ...]]) -> tuple[Any, ...]:
    """Chọn phần tử có trọng số ở phần tử cuối tuple."""
    weights = [x[-1] for x in items]
    return rng.choices(items, weights=weights, k=1)[0]


def seasonal_demand_weight(d: date, zone_code: str) -> float:
    """Trọng số nhu cầu theo mùa vụ du lịch An Giang 02 quý đầu 2026."""
    w = 1.0
    if d.weekday() in (4, 5):  # Đêm Thứ 6, Thứ 7
        w *= 1.45
    if date(2026, 2, 16) <= d <= date(2026, 2, 19):  # Đỉnh Tết Nguyên Đán
        w *= 2.40
    elif date(2026, 2, 14) <= d <= date(2026, 2, 22):  # Tuần Tết
        w *= 1.85
    elif date(2026, 4, 30) <= d <= date(2026, 5, 2):  # Nghỉ lễ 30/04 - 01/05
        w *= 2.10
    elif date(2026, 6, 6) <= d <= date(2026, 6, 12):  # Tuần lễ Vía Bà Chúa Xứ
        w *= 2.50 if zone_code == "CHAU_DOC" else 1.55
    elif d.month == 6:  # Mùa du lịch hè + hậu lễ Vía Bà
        w *= 1.25
    elif d.month == 1 and d.day <= 4:  # Tết Dương lịch
        w *= 1.50
    return w


def make_sha256(payload: str) -> str:
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def make_signature(payload_hash: str) -> str:
    sig = hashlib.sha512(f"ANGIANGSTAY_RSA_SIM::{payload_hash}".encode("utf-8")).hexdigest()
    return f"SIG_V1_{sig[:88]}"


def fmt_ts(dt: datetime) -> str:
    """Format timestamp theo giờ VN (bỏ offset cho cột TIMESTAMP không TZ trong V2)."""
    if dt.tzinfo is not None:
        dt = dt.astimezone(VN_TZ).replace(tzinfo=None)
    return dt.strftime("%Y-%m-%d %H:%M:%S")


def sql_val(val: Any) -> str:
    """Escape an toàn giá trị sang literal PostgreSQL."""
    if val is None:
        return "NULL"
    if isinstance(val, bool):
        return "TRUE" if val else "FALSE"
    if isinstance(val, (int, Decimal)):
        return str(val)
    if isinstance(val, date) and not isinstance(val, datetime):
        return f"'{val.isoformat()}'"
    if isinstance(val, datetime):
        return f"'{fmt_ts(val)}'"
    text = str(val).replace("'", "''")
    return f"'{text}'"


# ============================================================================
# 4. BỘ SINH DỮ LIỆU CHÍNH CHO 23 BẢNG
# ============================================================================

def generate_all_data(seed: int = RANDOM_SEED) -> dict[str, Any]:
    """Sinh trọn bộ dữ liệu nhất quán cho 23 bảng và trả về dict + thống kê."""
    rng = random.Random(seed)
    # Dùng RNG riêng cho review & affiliate weighting để KHÔNG làm lệch chuỗi bookings/GMV/RevPAR
    review_rng = random.Random(seed + 7777)
    aff_rng = random.Random(seed + 8888)

    # ------------------------------------------------------------------------
    # 4.1. USERS (160 tài khoản: 1 ADMIN, 15 HOST, 144 CUSTOMER gồm 4 Affiliate)
    # ------------------------------------------------------------------------
    users: list[dict[str, Any]] = []
    users.append({
        "id": 1,
        "email": "admin@angiangstay.vn",
        "password_hash": DEMO_PASSWORD_BCRYPT,
        "full_name": "Quản Trị Viên AnGiangStay",
        "phone": "02963850001",
        "role": "ADMIN",
        "token_version": 1,
        "is_locked": False,
        "failed_login_count": 0,
        "locked_until": None,
        "created_at": datetime(2025, 11, 1, 8, 0, 0, tzinfo=VN_TZ),
    })

    for idx, full_name in enumerate(HOST_NAMES, start=1):
        uid = 1 + idx
        users.append({
            "id": uid,
            "email": f"host{idx:02d}@angiangstay.vn",
            "password_hash": DEMO_PASSWORD_BCRYPT,
            "full_name": full_name,
            "phone": f"0918{100000 + idx * 137:06d}"[:10],
            "role": "HOST",
            "token_version": 1,
            "is_locked": False,
            "failed_login_count": 0,
            "locked_until": None,
            "created_at": datetime(2025, 11, 10 + (idx % 15), 9, 0, 0, tzinfo=VN_TZ),
        })

    affiliate_users = [
        (17, "khoa.review@angiangstay.vn", "Lê Đăng Khoa", "0909112201"),
        (18, "mientay.travel@angiangstay.vn", "Nguyễn Ngọc Hân", "0909112202"),
        (19, "angiang.foodie@angiangstay.vn", "Trần Quốc Khánh", "0909112203"),
        (20, "blog.phuot.ag@angiangstay.vn", "Phạm Gia Bảo", "0909112204"),
    ]
    for uid, email, fname, phone in affiliate_users:
        users.append({
            "id": uid,
            "email": email,
            "password_hash": DEMO_PASSWORD_BCRYPT,
            "full_name": fname,
            "phone": phone,
            "role": "CUSTOMER",
            "token_version": 1,
            "is_locked": False,
            "failed_login_count": 0,
            "locked_until": None,
            "created_at": datetime(2025, 12, 1, 10, 0, 0, tzinfo=VN_TZ),
        })

    customer_ids: list[int] = [17, 18, 19, 20]
    for i in range(1, 141):
        uid = 20 + i
        customer_ids.append(uid)
        fname = f"{rng.choice(LAST_NAMES)} {rng.choice(MIDDLE_NAMES)} {rng.choice(FIRST_NAMES)}"
        created = datetime(2025, 12, 1, 8, 0, 0, tzinfo=VN_TZ) + timedelta(
            days=rng.randint(0, 160), hours=rng.randint(0, 14), minutes=rng.randint(0, 59)
        )
        is_locked = i in (138, 139, 140)
        users.append({
            "id": uid,
            "email": f"khach{i:03d}@angiangstay.vn",
            "password_hash": DEMO_PASSWORD_BCRYPT,
            "full_name": fname,
            "phone": f"09{rng.randint(10000000, 99999999)}",
            "role": "CUSTOMER",
            "token_version": 1,
            "is_locked": is_locked,
            "failed_login_count": 5 if is_locked else 0,
            "locked_until": datetime(2026, 6, 25, 23, 59, 0, tzinfo=VN_TZ) if is_locked else None,
            "created_at": created,
        })

    # ------------------------------------------------------------------------
    # 4.2. ZONES, ATTRACTIONS, HOMESTAYS, ROOM_TYPES, ROOMS (40 phòng)
    # ------------------------------------------------------------------------
    zones = [
        {"id": z[0], "code": z[1], "name": z[2], "center_lat": z[3], "center_lng": z[4]}
        for z in ZONES_DATA
    ]
    attractions = [
        {"id": a[0], "zone_id": a[1], "name": a[2], "category": a[3], "lat": a[4], "lng": a[5]}
        for a in ATTRACTIONS_DATA
    ]

    homestays: list[dict[str, Any]] = []
    room_types: list[dict[str, Any]] = []
    rooms: list[dict[str, Any]] = []

    rt_id = 0
    room_id = 0
    room_meta: dict[int, dict[str, Any]] = {}

    for hs_id, zone_id, host_id, hs_name, slug, lat, lng, rt_specs in HOMESTAYS_SPEC:
        homestays.append({
            "id": hs_id,
            "zone_id": zone_id,
            "host_id": host_id,
            "name": hs_name,
            "slug": slug,
            "lat": lat,
            "lng": lng,
            "approval_status": "APPROVED",
            "avg_rating": Decimal("0.00"),
            "review_count": 0,
        })
        room_seq = 1
        for rt_name, base_price, max_guests, amenities, num_rooms in rt_specs:
            rt_id += 1
            room_types.append({
                "id": rt_id,
                "homestay_id": hs_id,
                "name": rt_name,
                "base_price": Decimal(str(base_price)),
                "max_guests": max_guests,
                "amenities": amenities,
            })
            for _ in range(num_rooms):
                room_id += 1
                code = f"P{hs_id:02d}{room_seq:02d}"
                room_seq += 1
                rooms.append({
                    "id": room_id,
                    "room_type_id": rt_id,
                    "room_code": code,
                    "is_active": True,
                    "created_at": datetime(2025, 12, 1, 8, 0, 0, tzinfo=VN_TZ),
                })
                room_meta[room_id] = {
                    "room_id": room_id,
                    "room_type_id": rt_id,
                    "homestay_id": hs_id,
                    "host_id": host_id,
                    "zone_id": zone_id,
                    "zone_code": ZONE_CODE_BY_ID[zone_id],
                    "base_price": Decimal(str(base_price)),
                    "max_guests": max_guests,
                }

    assert len(homestays) == 15
    assert len(rooms) == 40

    # ------------------------------------------------------------------------
    # 4.3. PRICING_RULES, EXPERIENCES, VOUCHERS, AFFILIATES, BLOGS
    # ------------------------------------------------------------------------
    pricing_rules = [
        {"id": 1, "zone_id": 1, "rule_name": "Lễ Vía Bà Chúa Xứ — Châu Đốc", "priority": 5,
         "start_date": date(2026, 6, 6), "end_date": date(2026, 6, 12), "multiplier": Decimal("1.40")},
        {"id": 2, "zone_id": None, "rule_name": "Cao điểm Tết Nguyên Đán 2026", "priority": 5,
         "start_date": date(2026, 2, 16), "end_date": date(2026, 2, 19), "multiplier": Decimal("1.40")},
        {"id": 3, "zone_id": None, "rule_name": "Tuần lễ Tết Nguyên Đán 2026", "priority": 4,
         "start_date": date(2026, 2, 14), "end_date": date(2026, 2, 22), "multiplier": Decimal("1.35")},
        {"id": 4, "zone_id": None, "rule_name": "Nghỉ lễ 30/04 – 01/05", "priority": 3,
         "start_date": date(2026, 4, 30), "end_date": date(2026, 5, 1), "multiplier": Decimal("1.30")},
        {"id": 5, "zone_id": 2, "rule_name": "Lễ Vía Bà Chúa Xứ — Tịnh Biên", "priority": 2,
         "start_date": date(2026, 6, 6), "end_date": date(2026, 6, 12), "multiplier": Decimal("1.25")},
        {"id": 6, "zone_id": 3, "rule_name": "Lễ Vía Bà Chúa Xứ — Tri Tôn", "priority": 2,
         "start_date": date(2026, 6, 6), "end_date": date(2026, 6, 12), "multiplier": Decimal("1.25")},
        {"id": 7, "zone_id": 4, "rule_name": "Lễ Vía Bà Chúa Xứ — Long Xuyên", "priority": 2,
         "start_date": date(2026, 6, 6), "end_date": date(2026, 6, 12), "multiplier": Decimal("1.25")},
    ]

    experiences = [
        {"id": e[0], "zone_id": e[1], "name": e[2], "price": e[3],
         "partner_name": e[4], "margin_rate": e[5], "is_active": True}
        for e in EXPERIENCES_DATA
    ]
    exp_by_zone: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for exp in experiences:
        exp_by_zone[exp["zone_id"]].append(exp)

    voucher_rows: dict[int, dict[str, Any]] = {}
    for vid, code, dtype, dval, min_ord, limit, vfrom, vto in VOUCHERS_SPEC:
        voucher_rows[vid] = {
            "id": vid,
            "code": code,
            "discount_type": dtype,
            "discount_value": dval,
            "min_order": min_ord,
            "usage_limit": limit,
            "used_count": 0,
            "valid_from": vfrom,
            "valid_to": vto,
        }

    affiliates = [
        {"id": 1, "user_id": 17, "code": "KHOA_REVIEW_AG", "channel": "tiktok", "click_count": 4800},
        {"id": 2, "user_id": 18, "code": "MIENTAY_TRAVEL", "channel": "facebook", "click_count": 6600},
        {"id": 3, "user_id": 19, "code": "ANGIANG_FOODIE", "channel": "youtube", "click_count": 1500},
        {"id": 4, "user_id": 20, "code": "BLOG_PHUOT_AG", "channel": "organic_seo", "click_count": 11400},
    ]
    aff_ids = [a["id"] for a in affiliates]
    aff_weights = [a["click_count"] for a in affiliates]

    blog_posts = []
    blog_post_homestays = []
    for bid, author_id, slug, title, meta_desc, content, views, hs_ids in BLOG_POSTS_SPEC:
        blog_posts.append({
            "id": bid,
            "author_id": author_id,
            "slug": slug,
            "title": title,
            "meta_desc": meta_desc,
            "content": content,
            "view_count": views,
        })
        for hid in hs_ids:
            blog_post_homestays.append({"blog_post_id": bid, "homestay_id": hid})

    # ------------------------------------------------------------------------
    # 4.4. XẾP LỊCH & SINH ~2.220 ĐƠN 02 QUÝ (KHÔNG TRÙNG PHÒNG, CÔNG SUẤT ~56%)
    # ------------------------------------------------------------------------
    all_days = [PERIOD_START + timedelta(days=i) for i in range((PERIOD_END - PERIOD_START).days + 1)]
    assert len(all_days) == 181

    # Theo dõi lịch phòng đã chiếm (chỉ cho PENDING_HOLD, CONFIRMED, COMPLETED — khớp btree_gist)
    occupied: dict[int, set[date]] = {r_id: set() for r_id in room_meta}

    # Tạo danh sách ứng viên (room_id, check_in) có trọng số mùa vụ để phân bổ 1.850 đơn COMPLETED
    # với tổng số đêm mục tiêu ~4.055 đêm / 7.240 = ~56.0%
    all_room_ids = list(room_meta.keys())
    completed_slots: list[tuple[int, date, int]] = []

    # Phân bổ độ dài lưu trú ưu tiên 2-3 đêm để tổng occupied_room_nights ~4.055 / 7.240 (~56.0%)
    night_length_pool = [(1, 0.17), (2, 0.38), (3, 0.35), (4, 0.10)]

    # Xây trọng số theo từng ngày cho mỗi phòng
    day_weights_by_zone: dict[str, list[float]] = {}
    for zcode in ("CHAU_DOC", "TINH_BIEN", "TRI_TON", "LONG_XUYEN"):
        day_weights_by_zone[zcode] = [seasonal_demand_weight(d, zcode) for d in all_days]

    # Ưu tiên xếp lịch theo mùa vụ (random weighted sampling), kiểm tra trống hoàn toàn
    attempts = 0
    max_attempts = 180000
    while len(completed_slots) < TARGET_COMPLETED and attempts < max_attempts:
        attempts += 1
        r_id = rng.choice(all_room_ids)
        zcode = room_meta[r_id]["zone_code"]
        check_in = rng.choices(all_days, weights=day_weights_by_zone[zcode], k=1)[0]
        nights = int(weighted_choice(rng, night_length_pool)[0])
        check_out = check_in + timedelta(days=nights)
        if check_out > MAX_CHECKOUT:
            nights = (MAX_CHECKOUT - check_in).days
            if nights <= 0:
                continue
            check_out = MAX_CHECKOUT

        stay_dates = [check_in + timedelta(days=k) for k in range(nights)]
        if any(sd in occupied[r_id] for sd in stay_dates):
            continue

        for sd in stay_dates:
            occupied[r_id].add(sd)
        completed_slots.append((r_id, check_in, nights))

    # Nếu gần đạt mà còn thiếu vài đơn do fragmentation, lấp bằng các khe trống 1-3 đêm còn lại
    if len(completed_slots) < TARGET_COMPLETED:
        free_gaps: list[tuple[int, date, int]] = []
        for r_id in all_room_ids:
            i = 0
            while i < len(all_days):
                if all_days[i] not in occupied[r_id]:
                    start = all_days[i]
                    run = 0
                    while i < len(all_days) and all_days[i] not in occupied[r_id] and run < 3:
                        run += 1
                        i += 1
                    free_gaps.append((r_id, start, run))
                else:
                    i += 1
        rng.shuffle(free_gaps)
        for r_id, start, run in free_gaps:
            if len(completed_slots) >= TARGET_COMPLETED:
                break
            nights = min(run, rng.choice([1, 2, 2, 3]))
            stay_dates = [start + timedelta(days=k) for k in range(nights)]
            if any(sd in occupied[r_id] for sd in stay_dates):
                continue
            for sd in stay_dates:
                occupied[r_id].add(sd)
            completed_slots.append((r_id, start, nights))

    assert len(completed_slots) == TARGET_COMPLETED, f"Chỉ xếp được {len(completed_slots)}/{TARGET_COMPLETED} đơn COMPLETED"

    # Danh sách tổng các bảng giao dịch
    bookings: list[dict[str, Any]] = []
    booking_nights: list[dict[str, Any]] = []
    booking_experiences: list[dict[str, Any]] = []
    payments: list[dict[str, Any]] = []
    payouts: list[dict[str, Any]] = []
    contracts: list[dict[str, Any]] = []
    reviews: list[dict[str, Any]] = []
    email_logs: list[dict[str, Any]] = []
    # Lưu metadata để sinh ngược tracking_events
    booking_tracking_meta: list[dict[str, Any]] = []

    booking_id = 0
    bn_id = 0
    be_id = 0
    pay_id = 0
    payout_id = 0
    contract_id = 0
    review_id = 0
    email_id = 0

    def try_pick_voucher(room_rev: Decimal, exp_rev: Decimal, now_dt: datetime) -> tuple[int | None, Decimal]:
        """Thử áp 1 trong 3 mã Voucher (~28% đơn áp voucher) theo đúng business_rules."""
        if rng.random() > 0.28:
            return None, Decimal("0")
        candidate_ids = [1, 2, 3]
        rng.shuffle(candidate_ids)
        for vid in candidate_ids:
            vr = voucher_rows[vid]
            if vr["used_count"] >= vr["usage_limit"]:
                continue
            v_obj = Voucher(
                code=vr["code"],
                discount_type=vr["discount_type"],
                discount_value=vr["discount_value"],
                min_order=vr["min_order"],
                usage_limit=vr["usage_limit"],
                used_count=vr["used_count"],
                valid_from=vr["valid_from"],
                valid_to=vr["valid_to"],
            )
            try:
                # Dùng chính validate_and_apply_voucher qua quote check
                from business_rules import validate_and_apply_voucher
                disc = validate_and_apply_voucher(v_obj, room_rev, exp_rev, now=now_dt)
                return vid, disc
            except VoucherValidationError:
                continue
        return None, Decimal("0")

    def build_experiences_for_booking(zone_id: int, guests: int) -> list[ExperienceItem]:
        """~36% đơn mua kèm 1-2 trải nghiệm bản địa trong cùng phân khu."""
        if rng.random() > 0.36:
            return []
        pool = exp_by_zone[zone_id]
        chosen = rng.sample(pool, k=1 if rng.random() < 0.78 else min(2, len(pool)))
        items: list[ExperienceItem] = []
        for e in chosen:
            qty = max(1, min(guests, rng.randint(1, guests)))
            items.append(
                ExperienceItem(
                    experience_id=e["id"],
                    quantity=qty,
                    unit_price=e["price"],
                    margin_rate=e["margin_rate"],
                )
            )
        return items

    def pick_lead_time_days(check_in_d: date, zone_code: str) -> int:
        """Lead time đặt trước: mùa lễ đặt sớm 12-35 ngày, ngày thường 2-14 ngày."""
        if (date(2026, 2, 14) <= check_in_d <= date(2026, 2, 22)
                or date(2026, 4, 30) <= check_in_d <= date(2026, 5, 1)
                or (date(2026, 6, 6) <= check_in_d <= date(2026, 6, 12) and zone_code == "CHAU_DOC")):
            return rng.randint(10, 35)
        return rng.randint(2, 16)

    def register_booking(
        *,
        r_id: int,
        check_in_d: date,
        nights: int,
        status: str,
        is_demo: bool,
        cancel_tier: str | None = None,
        is_noshow: bool = False,
        demo_created_at: datetime | None = None,
        demo_cancelled_at: datetime | None = None,
    ) -> None:
        nonlocal booking_id, bn_id, be_id, pay_id, payout_id, contract_id, review_id, email_id

        meta = room_meta[r_id]
        check_out_d = check_in_d + timedelta(days=nights)
        user_id = rng.choice(customer_ids)
        guests = rng.randint(1, meta["max_guests"])
        lead_days = pick_lead_time_days(check_in_d, meta["zone_code"]) if not is_demo else rng.randint(2, 10)
        created_at = datetime.combine(
            check_in_d - timedelta(days=lead_days),
            time(rng.randint(7, 22), rng.randint(0, 59), rng.randint(0, 59)),
            tzinfo=VN_TZ,
        )
        # Với đơn lịch sử Q1-Q2, giữ created_at không sớm hơn 01/12/2025
        if not is_demo and created_at < datetime(2025, 12, 1, 0, 0, 0, tzinfo=VN_TZ):
            created_at = datetime(2025, 12, 1, rng.randint(8, 20), rng.randint(0, 59), 0, tzinfo=VN_TZ)
        if is_demo and demo_created_at is not None:
            created_at = demo_created_at

        hold_expires_at = created_at + timedelta(minutes=15)
        exp_items = build_experiences_for_booking(meta["zone_id"], guests)

        # Tính báo giá ban đầu (chưa voucher) để chọn voucher hợp lệ
        base_quote = calculate_booking_quote(
            base_price=meta["base_price"],
            zone_code=meta["zone_code"],
            check_in=check_in_d,
            check_out=check_out_d,
            experiences=exp_items,
            voucher=None,
            now=created_at,
        )

        # Chỉ áp voucher khi created_at nằm trong hiệu lực voucher (>= 2026-01-01)
        voucher_id = None
        voucher_obj = None
        if created_at >= datetime(2026, 1, 1, 0, 0, 0, tzinfo=VN_TZ):
            voucher_id, _ = try_pick_voucher(base_quote.room_revenue, base_quote.experience_revenue, created_at)
            if voucher_id is not None:
                vr = voucher_rows[voucher_id]
                voucher_obj = Voucher(
                    code=vr["code"],
                    discount_type=vr["discount_type"],
                    discount_value=vr["discount_value"],
                    min_order=vr["min_order"],
                    usage_limit=vr["usage_limit"],
                    used_count=vr["used_count"],
                    valid_from=vr["valid_from"],
                    valid_to=vr["valid_to"],
                )

        quote = calculate_booking_quote(
            base_price=meta["base_price"],
            zone_code=meta["zone_code"],
            check_in=check_in_d,
            check_out=check_out_d,
            experiences=exp_items,
            voucher=voucher_obj,
            now=created_at,
        )

        # Cập nhật lượt dùng voucher đúng vòng đời (EXPIRED nhả lượt, còn lại giữ lượt)
        if voucher_id is not None and status != "EXPIRED":
            voucher_rows[voucher_id]["used_count"] += 1

        # Affiliate (~22% đơn đến từ KOL/Blog affiliate, phân bổ tỷ lệ thuận với click_count)
        if rng.random() < 0.22:
            _ = rng.randrange(4)  # giữ nguyên nhịp tiêu thụ rng chính
            affiliate_id = aff_rng.choices(aff_ids, weights=aff_weights, k=1)[0]
        else:
            affiliate_id = None

        booking_id += 1
        prefix = "DEMO" if is_demo else "AG26"
        booking_code = f"{prefix}-{booking_id:05d}"

        checked_in_at = None
        checked_out_at = None
        checked_in_by = None
        cancelled_at = None
        refund_rate = None
        refund_amount = None
        settlement = None

        if status == "COMPLETED":
            checked_in_at = datetime.combine(
                check_in_d, time(rng.randint(14, 17), rng.randint(0, 59), 0), tzinfo=VN_TZ
            )
            checked_out_at = datetime.combine(
                check_out_d, time(rng.randint(9, 12), rng.randint(0, 59), 0), tzinfo=VN_TZ
            )
            checked_in_by = meta["host_id"]
            settlement = settle_completed_booking(
                room_revenue=quote.room_revenue,
                experience_revenue=quote.experience_revenue,
                experience_margin=quote.experience_margin,
                voucher_discount=quote.voucher_discount,
            )
        elif status == "CANCELLED":
            deadline = get_checkin_deadline(check_in_d)
            if is_demo and demo_cancelled_at is not None:
                cancelled_at = demo_cancelled_at
                settlement = settle_cancelled_booking(
                    room_revenue=quote.room_revenue,
                    experience_revenue=quote.experience_revenue,
                    voucher_discount=quote.voucher_discount,
                    cancel_at=cancelled_at,
                    check_in=check_in_d,
                    is_noshow=is_noshow,
                )
            elif is_noshow:
                cancelled_at = get_noshow_threshold(check_in_d) + timedelta(minutes=rng.randint(5, 45))
                settlement = settle_cancelled_booking(
                    room_revenue=quote.room_revenue,
                    experience_revenue=quote.experience_revenue,
                    voucher_discount=quote.voucher_discount,
                    is_noshow=True,
                )
            else:
                if cancel_tier == "80":
                    cancelled_at = deadline - timedelta(hours=rng.randint(74, 140))
                elif cancel_tier == "50":
                    cancelled_at = deadline - timedelta(hours=rng.randint(25, 70))
                else:
                    cancelled_at = deadline - timedelta(hours=rng.randint(2, 23))
                if cancelled_at <= created_at + timedelta(minutes=20):
                    cancelled_at = created_at + timedelta(minutes=30)
                settlement = settle_cancelled_booking(
                    room_revenue=quote.room_revenue,
                    experience_revenue=quote.experience_revenue,
                    voucher_discount=quote.voucher_discount,
                    cancel_at=cancelled_at,
                    check_in=check_in_d,
                )
            refund_rate = settlement.refund_rate
            refund_amount = settlement.refund_amount

        bookings.append({
            "id": booking_id,
            "booking_code": booking_code,
            "user_id": user_id,
            "homestay_id": meta["homestay_id"],
            "room_id": r_id,
            "voucher_id": voucher_id,
            "affiliate_id": affiliate_id,
            "check_in": check_in_d,
            "check_out": check_out_d,
            "nights": quote.nights,
            "guests": guests,
            "created_at": created_at,
            "room_revenue": quote.room_revenue,
            "experience_revenue": quote.experience_revenue,
            "voucher_discount": quote.voucher_discount,
            "total_amount": quote.total_amount,
            "status": status,
            "hold_expires_at": hold_expires_at,
            "checked_in_at": checked_in_at,
            "checked_out_at": checked_out_at,
            "checked_in_by": checked_in_by,
            "cancelled_at": cancelled_at,
            "refund_rate": refund_rate,
            "refund_amount": refund_amount,
            "is_demo": is_demo,
        })

        # booking_nights
        for nq in quote.night_breakdown:
            bn_id += 1
            booking_nights.append({
                "id": bn_id,
                "booking_id": booking_id,
                "room_id": r_id,
                "stay_date": nq.stay_date,
                "base_price": nq.base_price,
                "factor": nq.factor,
                "night_price": nq.night_price,
            })

        # booking_experiences
        for eq in quote.experience_breakdown:
            be_id += 1
            booking_experiences.append({
                "id": be_id,
                "booking_id": booking_id,
                "experience_id": eq.experience_id,
                "quantity": eq.quantity,
                "unit_price": eq.unit_price,
                "subtotal": eq.subtotal,
                "margin_rate_snapshot": eq.margin_rate_snapshot,
                "platform_margin": eq.platform_margin,
            })

        # payments, contracts, payouts, emails, reviews
        paid_at = created_at + timedelta(minutes=rng.randint(2, 12))
        recipient_email = users[user_id - 1]["email"]

        if status in ("CONFIRMED", "COMPLETED", "CANCELLED"):
            pay_id += 1
            pay_status = "REFUNDED" if (status == "CANCELLED" and refund_amount and refund_amount > 0) else "PAID"
            payments.append({
                "id": pay_id,
                "booking_id": booking_id,
                "tx_id": f"VQR{booking_id:07d}{rng.randint(100, 999)}",
                "amount": quote.total_amount,
                "payment_method": "VIETQR_SANDBOX",
                "status": pay_status,
                "hmac_verified": True,
                "webhook_timestamp": paid_at,
                "paid_at": paid_at,
            })

            contract_id += 1
            c_code = f"HD-{booking_code}"
            p_hash = make_sha256(f"{booking_code}|{user_id}|{r_id}|{check_in_d}|{quote.total_amount}")
            contracts.append({
                "id": contract_id,
                "booking_id": booking_id,
                "contract_code": c_code,
                "payload_hash": p_hash,
                "digital_signature": make_signature(p_hash),
                "qr_verify_token": f"QR_{booking_code}_{p_hash[:16]}",
                "signed_at": paid_at + timedelta(seconds=3),
            })

            # Email 1: E_CONTRACT (luôn gửi sau thanh toán)
            email_id += 1
            email_logs.append({
                "id": email_id,
                "booking_id": booking_id,
                "recipient_email": recipient_email,
                "email_type": "E_CONTRACT",
                "status": "SENT",
                "sent_at": paid_at + timedelta(seconds=10),
            })

            # Email 2: CHECKIN_GUIDE (gửi trước check-in 24h; với đơn demo không gửi ngày tương lai)
            if status in ("COMPLETED", "CONFIRMED"):
                guide_time = max(paid_at + timedelta(minutes=5), get_checkin_deadline(check_in_d) - timedelta(hours=24))
                if not is_demo or guide_time <= DEMO_REFERENCE_NOW:
                    email_id += 1
                    email_logs.append({
                        "id": email_id,
                        "booking_id": booking_id,
                        "recipient_email": recipient_email,
                        "email_type": "CHECKIN_GUIDE",
                        "status": "SENT",
                        "sent_at": guide_time,
                    })

            # Email 3: TOUR_UPSELL (nếu chưa mua tour & đơn COMPLETED/CONFIRMED)
            if status in ("COMPLETED", "CONFIRMED") and not exp_items and rng.random() < 0.50:
                upsell_time = paid_at + timedelta(hours=6)
                if not is_demo or upsell_time <= DEMO_REFERENCE_NOW:
                    email_id += 1
                    email_logs.append({
                        "id": email_id,
                        "booking_id": booking_id,
                        "recipient_email": recipient_email,
                        "email_type": "TOUR_UPSELL",
                        "status": "SENT",
                        "sent_at": upsell_time,
                    })

        elif status == "EXPIRED" and rng.random() < 0.35:
            pay_id += 1
            payments.append({
                "id": pay_id,
                "booking_id": booking_id,
                "tx_id": f"VQR_FAIL_{booking_id:07d}",
                "amount": quote.total_amount,
                "payment_method": "VIETQR_SANDBOX",
                "status": "FAILED",
                "hmac_verified": False,
                "webhook_timestamp": hold_expires_at,
                "paid_at": None,
            })

        # payouts cho COMPLETED & CANCELLED
        if settlement is not None:
            assert_escrow_balanced(settlement)
            payout_id += 1
            is_released = (not is_demo and check_out_d <= date(2026, 6, 25)) or (is_demo and status == "COMPLETED" and booking_id % 2 == 0)
            rel_base = checked_out_at if checked_out_at is not None else cancelled_at
            released_at = (rel_base + timedelta(days=2)) if (is_released and rel_base is not None) else None
            if is_demo and released_at is not None and released_at > DEMO_REFERENCE_NOW:
                released_at = min(DEMO_REFERENCE_NOW - timedelta(hours=2), rel_base + timedelta(hours=6))
            payouts.append({
                "id": payout_id,
                "booking_id": booking_id,
                "host_id": meta["host_id"],
                "payout_type": settlement.payout_type,
                "base_room_amount": settlement.base_room_amount,
                "commission_rate": Decimal("0.15"),
                "platform_commission": settlement.platform_commission,
                "host_amount": settlement.host_amount,
                "status": "PAID" if is_released else "PENDING",
                "released_by": 1 if is_released else None,
                "released_at": released_at,
            })

        # reviews + Email REVIEW_REQUEST cho ~62% đơn COMPLETED
        if status == "COMPLETED" and checked_out_at is not None:
            email_id += 1
            email_logs.append({
                "id": email_id,
                "booking_id": booking_id,
                "recipient_email": recipient_email,
                "email_type": "REVIEW_REQUEST",
                "status": "SENT",
                "sent_at": checked_out_at + timedelta(hours=3),
            })
            if rng.random() < 0.62:
                review_id += 1
                # Giữ nguyên bit tiêu thụ của rng chính để bảo toàn 100% chuỗi bookings / GMV / RevPAR
                old_rating = rng.choices([5, 4, 3], weights=[0.64, 0.28, 0.08], k=1)[0]
                _ = rng.randrange(5 if old_rating == 5 else (3 if old_rating == 4 else 2))
                rating = review_rng.choices([5, 4, 3, 2, 1], weights=[0.62, 0.26, 0.08, 0.03, 0.01], k=1)[0]
                comment = pick_review_comment(review_rng, rating, meta["zone_code"])
                rev_created = checked_out_at + timedelta(days=rng.randint(1, 5))
                if is_demo and rev_created > DEMO_REFERENCE_NOW:
                    rev_created = min(DEMO_REFERENCE_NOW - timedelta(hours=1), checked_out_at + timedelta(hours=12))
                reviews.append({
                    "id": review_id,
                    "booking_id": booking_id,
                    "user_id": user_id,
                    "homestay_id": meta["homestay_id"],
                    "rating": rating,
                    "comment": comment,
                    "created_at": rev_created,
                })

        # Lưu thông tin để sinh ngược tracking_events
        booking_tracking_meta.append({
            "booking_id": booking_id,
            "user_id": user_id,
            "created_at": created_at,
            "status": status,
            "is_demo": is_demo,
            "affiliate_id": affiliate_id,
        })

    # 1) Sinh 1.850 đơn COMPLETED
    for r_id, check_in_d, nights in completed_slots:
        register_booking(r_id=r_id, check_in_d=check_in_d, nights=nights, status="COMPLETED", is_demo=False)

    # 2) Sinh 250 đơn CANCELLED (40% hoàn 80%, 35% hoàn 50%, 15% hoàn 0%, 10% No-show)
    cancel_tiers = (
        [("80", False)] * 100
        + [("50", False)] * 88
        + [("0", False)] * 37
        + [("0", True)] * 25
    )
    rng.shuffle(cancel_tiers)
    for tier, noshow_flag in cancel_tiers:
        r_id = rng.choice(all_room_ids)
        zcode = room_meta[r_id]["zone_code"]
        check_in_d = rng.choices(all_days[:-2], weights=day_weights_by_zone[zcode][:-2], k=1)[0]
        nights = rng.choice([1, 2, 2, 3])
        if check_in_d + timedelta(days=nights) > MAX_CHECKOUT:
            nights = max(1, (MAX_CHECKOUT - check_in_d).days)
        register_booking(
            r_id=r_id,
            check_in_d=check_in_d,
            nights=nights,
            status="CANCELLED",
            is_demo=False,
            cancel_tier=tier,
            is_noshow=noshow_flag,
        )

    # 3) Sinh 120 đơn EXPIRED (hết 15 phút giữ chỗ)
    for _ in range(TARGET_EXPIRED):
        r_id = rng.choice(all_room_ids)
        zcode = room_meta[r_id]["zone_code"]
        check_in_d = rng.choices(all_days[:-2], weights=day_weights_by_zone[zcode][:-2], k=1)[0]
        nights = rng.choice([1, 2, 2, 3])
        if check_in_d + timedelta(days=nights) > MAX_CHECKOUT:
            nights = max(1, (MAX_CHECKOUT - check_in_d).days)
        register_booking(r_id=r_id, check_in_d=check_in_d, nights=nights, status="EXPIRED", is_demo=False)

    # 4) Sinh 20 đơn DEMO tháng 12/2026 (is_demo = TRUE), KHÔNG trùng phòng nhau
    #    Mốc thời gian nhất quán với DEMO_REFERENCE_NOW (12/12/2026 21:30+07:00):
    #    - 4 PENDING_HOLD : vừa tạo vài phút trước (hold_expires_at còn hiệu lực)
    #    - 8 CONFIRMED    : đã đặt trong quá khứ (05–11/12), check-in sắp tới (13–26/12)
    #    - 5 COMPLETED    : đã ở & trả phòng xong trước 12/12 (check_in 01–08/12, check_out <= 10/12)
    #    - 3 CANCELLED    : đã hủy trước 12/12 21:30 đủ 3 mốc (80%, 50%, 0% No-show)
    demo_occupied: dict[int, set[date]] = {r_id: set() for r_id in room_meta}
    demo_plan = [
        # (status, check_in, created_at, cancel_tier, is_noshow, cancelled_at)
        ("PENDING_HOLD", date(2026, 12, 16), DEMO_REFERENCE_NOW - timedelta(minutes=3), None, False, None),
        ("PENDING_HOLD", date(2026, 12, 18), DEMO_REFERENCE_NOW - timedelta(minutes=5), None, False, None),
        ("PENDING_HOLD", date(2026, 12, 20), DEMO_REFERENCE_NOW - timedelta(minutes=7), None, False, None),
        ("PENDING_HOLD", date(2026, 12, 22), DEMO_REFERENCE_NOW - timedelta(minutes=9), None, False, None),
        ("CONFIRMED", date(2026, 12, 13), datetime(2026, 12, 5, 10, 15, 0, tzinfo=VN_TZ), None, False, None),
        ("CONFIRMED", date(2026, 12, 14), datetime(2026, 12, 6, 14, 20, 0, tzinfo=VN_TZ), None, False, None),
        ("CONFIRMED", date(2026, 12, 15), datetime(2026, 12, 7, 9, 45, 0, tzinfo=VN_TZ), None, False, None),
        ("CONFIRMED", date(2026, 12, 17), datetime(2026, 12, 8, 16, 10, 0, tzinfo=VN_TZ), None, False, None),
        ("CONFIRMED", date(2026, 12, 19), datetime(2026, 12, 9, 11, 30, 0, tzinfo=VN_TZ), None, False, None),
        ("CONFIRMED", date(2026, 12, 21), datetime(2026, 12, 10, 15, 5, 0, tzinfo=VN_TZ), None, False, None),
        ("CONFIRMED", date(2026, 12, 23), datetime(2026, 12, 11, 8, 50, 0, tzinfo=VN_TZ), None, False, None),
        ("CONFIRMED", date(2026, 12, 25), datetime(2026, 12, 11, 19, 10, 0, tzinfo=VN_TZ), None, False, None),
        ("COMPLETED", date(2026, 12, 1), datetime(2026, 11, 24, 10, 0, 0, tzinfo=VN_TZ), None, False, None),
        ("COMPLETED", date(2026, 12, 2), datetime(2026, 11, 25, 14, 30, 0, tzinfo=VN_TZ), None, False, None),
        ("COMPLETED", date(2026, 12, 4), datetime(2026, 11, 27, 9, 20, 0, tzinfo=VN_TZ), None, False, None),
        ("COMPLETED", date(2026, 12, 6), datetime(2026, 11, 29, 16, 40, 0, tzinfo=VN_TZ), None, False, None),
        ("COMPLETED", date(2026, 12, 8), datetime(2026, 12, 1, 11, 15, 0, tzinfo=VN_TZ), None, False, None),
        ("CANCELLED", date(2026, 12, 20), datetime(2026, 12, 2, 10, 0, 0, tzinfo=VN_TZ), "80", False, datetime(2026, 12, 10, 10, 0, 0, tzinfo=VN_TZ)),
        ("CANCELLED", date(2026, 12, 14), datetime(2026, 12, 3, 15, 0, 0, tzinfo=VN_TZ), "50", False, datetime(2026, 12, 12, 10, 0, 0, tzinfo=VN_TZ)),
        ("CANCELLED", date(2026, 12, 11), datetime(2026, 12, 1, 9, 0, 0, tzinfo=VN_TZ), "0", True, datetime(2026, 12, 11, 22, 20, 0, tzinfo=VN_TZ)),
    ]
    assert len(demo_plan) == TARGET_DEMO_BOOKINGS
    for idx_demo, (d_status, check_in_d, d_created, d_tier, d_noshow, d_cancelled) in enumerate(demo_plan):
        r_id = all_room_ids[idx_demo % len(all_room_ids)]
        nights = 2
        if d_status in ("PENDING_HOLD", "CONFIRMED", "COMPLETED"):
            while any((check_in_d + timedelta(days=k)) in demo_occupied[r_id] for k in range(nights)):
                check_in_d += timedelta(days=1)
            for k in range(nights):
                demo_occupied[r_id].add(check_in_d + timedelta(days=k))
        register_booking(
            r_id=r_id,
            check_in_d=check_in_d,
            nights=nights,
            status=d_status,
            is_demo=True,
            cancel_tier=d_tier,
            is_noshow=d_noshow,
            demo_created_at=d_created,
            demo_cancelled_at=d_cancelled,
        )

    # Cập nhật lại avg_rating và review_count trên homestays cho khớp 100% với bảng reviews
    ratings_by_hs: dict[int, list[int]] = defaultdict(list)
    for rev in reviews:
        ratings_by_hs[rev["homestay_id"]].append(rev["rating"])
    for hs in homestays:
        r_list = ratings_by_hs[hs["id"]]
        if r_list:
            avg = (Decimal(sum(r_list)) / Decimal(len(r_list))).quantize(Decimal("0.01"))
            hs["avg_rating"] = avg
            hs["review_count"] = len(r_list)

    # ------------------------------------------------------------------------
    # 4.5. ROOM_LOCKS (~50 ngày khóa thủ công từ Host, KHÔNG trùng lịch đơn)
    # ------------------------------------------------------------------------
    room_locks: list[dict[str, Any]] = []
    lock_reasons = [
        "Khách đặt trực tiếp tại Homestay (Walk-in)",
        "Bảo trì máy lạnh và tổng vệ sinh định kỳ",
        "Gia đình chủ Homestay sử dụng phòng",
        "Nâng cấp nội thất gỗ & rèm cửa",
    ]
    lock_used: set[tuple[int, date]] = set()
    lock_id = 0
    for r_id in all_room_ids:
        free_days = [d for d in all_days if d not in occupied[r_id]]
        if not free_days:
            continue
        k_locks = 1 if r_id % 3 != 0 else 2
        picked = rng.sample(free_days, k=min(k_locks, len(free_days)))
        for ld in picked:
            if (r_id, ld) in lock_used:
                continue
            lock_used.add((r_id, ld))
            lock_id += 1
            room_locks.append({
                "id": lock_id,
                "room_id": r_id,
                "locked_by": room_meta[r_id]["host_id"],
                "lock_date": ld,
                "reason": rng.choice(lock_reasons),
            })

    # ------------------------------------------------------------------------
    # 4.6. TRACKING_EVENTS (~51.000 dòng BI + ~80 demo, SINH NGƯỢC TỪ BOOKINGS)
    # Phễu chuẩn 30.000 sessions:
    #   page_view         = 30.000 (100%)
    #   homestay_view     = 12.000 ( 40%)
    #   select_room       =  4.200 ( 14%)
    #   start_checkout    =  2.700 (  9%)
    #   booking_confirmed =  2.100 (  7%)  <-- khớp 1.850 COMPLETED + 250 CANCELLED
    # ------------------------------------------------------------------------
    tracking_events: list[dict[str, Any]] = []
    te_id = 0
    session_counter = 0

    aff_utm_map = {
        1: ("tiktok", "aff_khoa_review_ag"),
        2: ("facebook", "aff_mientay_travel"),
        3: ("youtube", "aff_angiang_foodie"),
        4: ("organic_seo", "aff_blog_phuot_ag"),
    }

    def pick_utm_and_device(aff_id: int | None) -> tuple[str, str, str]:
        if aff_id is not None:
            utm_src, utm_camp = aff_utm_map[aff_id]
        else:
            utm_src, utm_camp, _ = weighted_choice(rng, UTM_CHOICES)
        dev, _ = weighted_choice(rng, DEVICE_CHOICES)
        return utm_src, utm_camp, dev

    def append_funnel_session(
        max_step_idx: int,  # 0..4
        end_time: datetime,
        user_id: int | None,
        booking_id_ref: int | None,
        aff_id: int | None,
        is_demo: bool,
    ) -> None:
        nonlocal te_id, session_counter
        session_counter += 1
        sid = f"SES_{'DEMO' if is_demo else '2026'}_{session_counter:06d}"
        utm_src, utm_camp, dev = pick_utm_and_device(aff_id)

        # Sinh chuỗi thời gian tăng dần kết thúc tại <= end_time (bắt buộc event_time <= booking.created_at)
        offsets_sec = [0]
        for _ in range(max_step_idx):
            offsets_sec.append(offsets_sec[-1] + rng.randint(45, 360))
        total_span = offsets_sec[-1]
        start_time = end_time - timedelta(seconds=total_span)

        for step_i in range(max_step_idx + 1):
            te_id += 1
            ev_time = start_time + timedelta(seconds=offsets_sec[step_i])
            tracking_events.append({
                "id": te_id,
                "session_id": sid,
                "user_id": user_id,
                "booking_id": booking_id_ref,
                "event_name": FUNNEL_STEPS[step_i],
                "utm_source": utm_src,
                "utm_campaign": utm_camp,
                "device_type": dev,
                "event_time": ev_time,
                "is_demo": is_demo,
            })

    # (A) Sinh ngược từ 2.100 đơn BI đã xác nhận thanh toán (COMPLETED + CANCELLED) -> đủ 5 bước
    confirmed_bi_count = 0
    expired_bi_count = 0
    for bm in booking_tracking_meta:
        if bm["is_demo"]:
            max_step = 4 if bm["status"] != "PENDING_HOLD" else 3
            append_funnel_session(
                max_step_idx=max_step,
                end_time=bm["created_at"],
                user_id=bm["user_id"],
                booking_id_ref=bm["booking_id"],
                aff_id=bm["affiliate_id"],
                is_demo=True,
            )
            continue

        anchor_ts = bm["created_at"]

        if bm["status"] in ("COMPLETED", "CANCELLED"):
            confirmed_bi_count += 1
            append_funnel_session(
                max_step_idx=4,
                end_time=anchor_ts,
                user_id=bm["user_id"],
                booking_id_ref=bm["booking_id"],
                aff_id=bm["affiliate_id"],
                is_demo=False,
            )
        elif bm["status"] == "EXPIRED":
            expired_bi_count += 1
            append_funnel_session(
                max_step_idx=3,
                end_time=anchor_ts,
                user_id=bm["user_id"],
                booking_id_ref=bm["booking_id"],
                aff_id=bm["affiliate_id"],
                is_demo=False,
            )

    assert confirmed_bi_count == TARGET_COMPLETED + TARGET_CANCELLED  # 2.100

    # (B) Sinh thêm các phiên KHÔNG MUA dừng ở bước 1..4 để khớp tuyệt đối phễu 100-40-14-9-7%
    #   Dừng ở start_checkout (step 3): 2.700 - 2.100 - 120(EXPIRED) = 480 phiên
    #   Dừng ở select_room    (step 2): 4.200 - 2.700 = 1.500 phiên
    #   Dừng ở homestay_view  (step 1): 12.000 - 4.200 = 7.800 phiên
    #   Dừng ở page_view      (step 0): 30.000 - 12.000 = 18.000 phiên
    # Tổng phiên không mua = 18.000 + 7.800 + 1.500 + 480 = 27.780 phiên!
    non_buying_plan = [
        (3, 2700 - confirmed_bi_count - expired_bi_count),
        (2, 4200 - 2700),
        (1, 12000 - 4200),
        (0, TARGET_TOTAL_SESSIONS - 12000),
    ]
    global_day_weights = [seasonal_demand_weight(d, "CHAU_DOC") for d in all_days]

    for stop_step, count in non_buying_plan:
        for _ in range(count):
            ev_day = rng.choices(all_days, weights=global_day_weights, k=1)[0]
            end_ts = datetime.combine(
                ev_day,
                time(rng.randint(6, 23), rng.randint(0, 59), rng.randint(0, 59)),
                tzinfo=VN_TZ,
            )
            uid = rng.choice(customer_ids) if (stop_step >= 2 and rng.random() < 0.45) else None
            append_funnel_session(
                max_step_idx=stop_step,
                end_time=end_ts,
                user_id=uid,
                booking_id_ref=None,
                aff_id=None,
                is_demo=False,
            )

    # ------------------------------------------------------------------------
    # 4.7. SECURITY_LOGS (400 bản ghi đủ 5 loại cảnh báo an toàn)
    # ------------------------------------------------------------------------
    security_plan = [
        ("BRUTE_FORCE", 130, "/api/v1/auth/login",
         "Phát hiện đăng nhập sai mật khẩu quá 5 lần liên tiếp; đã kích hoạt khóa tạm tài khoản."),
        ("BOOKING_SPAM", 95, "/api/v1/bookings/hold",
         "IP gửi yêu cầu giữ chỗ liên tục vượt ngưỡng rate-limit (>10 yêu cầu/phút)."),
        ("UNAUTHORIZED_ACCESS", 75, "/api/v1/host/homestays/manage",
         "Truy cập trái phép tài nguyên thuộc Host khác hoặc Admin endpoint (chặn Ownership/RBAC)."),
        ("ABNORMAL_CANCELLATION", 55, "/api/v1/bookings/cancel",
         "Tài khoản có tỷ lệ hủy đơn bất thường trong 7 ngày; đánh dấu theo dõi."),
        ("WEBHOOK_SIGNATURE_ERROR", 45, "/api/v1/payments/webhook/vietqr",
         "Chữ ký HMAC-SHA256 không hợp lệ hoặc timestamp webhook quá hạn chống replay."),
    ]
    security_logs: list[dict[str, Any]] = []
    sec_id = 0
    for ev_type, count, resource, detail in security_plan:
        for _ in range(count):
            sec_id += 1
            log_day = rng.choices(all_days, weights=global_day_weights, k=1)[0]
            ts = datetime.combine(
                log_day, time(rng.randint(0, 23), rng.randint(0, 59), rng.randint(0, 59)), tzinfo=VN_TZ
            )
            uid = rng.choice(customer_ids) if ev_type != "WEBHOOK_SIGNATURE_ERROR" else None
            role_snap = "CUSTOMER" if uid is not None else "ANONYMOUS"
            ip = f"{rng.choice(['113.161', '14.169', '171.244', '42.118', '27.72'])}.{rng.randint(1, 254)}.{rng.randint(1, 254)}"
            security_logs.append({
                "id": sec_id,
                "event_type": ev_type,
                "user_id": uid,
                "role_snapshot": role_snap,
                "ip_address": ip,
                "target_resource": resource,
                "detail": detail,
                "created_at": ts,
            })

    assert len(security_logs) == TARGET_SECURITY_LOGS

    # ------------------------------------------------------------------------
    # 4.7b. CHUẨN HÓA MỐC users.created_at LUÔN SỚM HƠN MỌI HOẠT ĐỘNG CỦA USER
    #       (đảm bảo 0 đơn, 0 tracking_events và 0 security_logs xảy ra trước khi
    #        tài khoản tồn tại, đồng thời bảo toàn 100% chỉ số BI).
    # ------------------------------------------------------------------------
    earliest_activity: dict[int, datetime] = {}
    for b in bookings:
        uid = b["user_id"]
        if uid not in earliest_activity or b["created_at"] < earliest_activity[uid]:
            earliest_activity[uid] = b["created_at"]
    for te in tracking_events:
        uid = te["user_id"]
        if uid is not None and (uid not in earliest_activity or te["event_time"] < earliest_activity[uid]):
            earliest_activity[uid] = te["event_time"]
    for sl in security_logs:
        uid = sl["user_id"]
        if uid is not None and (uid not in earliest_activity or sl["created_at"] < earliest_activity[uid]):
            earliest_activity[uid] = sl["created_at"]

    for u in users:
        uid = u["id"]
        if uid in earliest_activity and u["created_at"] >= earliest_activity[uid]:
            u["created_at"] = earliest_activity[uid] - timedelta(
                days=review_rng.randint(1, 7),
                hours=review_rng.randint(1, 12),
            )

    # ------------------------------------------------------------------------
    # 4.8. THỐNG KÊ TỔNG HỢP
    # ------------------------------------------------------------------------
    bi_completed_nights = sum(
        b["nights"] for b in bookings if not b["is_demo"] and b["status"] == "COMPLETED"
    )
    occupancy_rate = bi_completed_nights / (len(rooms) * len(all_days))

    funnel_sessions: dict[str, set[str]] = defaultdict(set)
    for te in tracking_events:
        if not te["is_demo"]:
            funnel_sessions[te["event_name"]].add(te["session_id"])

    summary = {
        "demo_password_plain": DEMO_PASSWORD_PLAIN,
        "table_counts": {
            "users": len(users),
            "zones": len(zones),
            "attractions": len(attractions),
            "homestays": len(homestays),
            "room_types": len(room_types),
            "rooms": len(rooms),
            "pricing_rules": len(pricing_rules),
            "room_locks": len(room_locks),
            "experiences": len(experiences),
            "vouchers": len(voucher_rows),
            "affiliates": len(affiliates),
            "bookings_total": len(bookings),
            "bookings_bi_q1_q2": sum(1 for b in bookings if not b["is_demo"]),
            "bookings_bi_by_status": dict(Counter(b["status"] for b in bookings if not b["is_demo"])),
            "bookings_demo_dec_2026": sum(1 for b in bookings if b["is_demo"]),
            "booking_nights": len(booking_nights),
            "booking_experiences": len(booking_experiences),
            "payments": len(payments),
            "payouts": len(payouts),
            "contracts": len(contracts),
            "blog_posts": len(blog_posts),
            "blog_post_homestays": len(blog_post_homestays),
            "reviews": len(reviews),
            "email_logs": len(email_logs),
            "tracking_events_total": len(tracking_events),
            "tracking_events_bi": sum(1 for te in tracking_events if not te["is_demo"]),
            "security_logs": len(security_logs),
        },
        "kpi_preview": {
            "available_room_nights_q1_q2": len(rooms) * len(all_days),
            "occupied_room_nights_completed": bi_completed_nights,
            "occupancy_rate_pct": round(occupancy_rate * 100, 2),
            "funnel_unique_sessions": {step: len(funnel_sessions[step]) for step in FUNNEL_STEPS},
            "funnel_conversion_pct": {
                step: round(len(funnel_sessions[step]) * 100 / len(funnel_sessions["page_view"]), 2)
                for step in FUNNEL_STEPS
            },
            "voucher_used_counts": {v["code"]: v["used_count"] for v in voucher_rows.values()},
            "security_logs_by_type": dict(Counter(s["event_type"] for s in security_logs)),
        },
    }

    return {
        "tables": {
            "users": users,
            "zones": zones,
            "attractions": attractions,
            "homestays": homestays,
            "room_types": room_types,
            "rooms": rooms,
            "pricing_rules": pricing_rules,
            "room_locks": room_locks,
            "experiences": experiences,
            "vouchers": list(voucher_rows.values()),
            "affiliates": affiliates,
            "bookings": bookings,
            "booking_nights": booking_nights,
            "booking_experiences": booking_experiences,
            "payments": payments,
            "payouts": payouts,
            "contracts": contracts,
            "blog_posts": blog_posts,
            "blog_post_homestays": blog_post_homestays,
            "reviews": reviews,
            "email_logs": email_logs,
            "tracking_events": tracking_events,
            "security_logs": security_logs,
        },
        "summary": summary,
    }


# ============================================================================
# 5. XUẤT FILE SQL THUẦN POSTGRESQL 16 (BATCH INSERT + RESET SEQUENCES)
# ============================================================================

INSERT_ORDER: list[tuple[str, list[str], bool]] = [
    ("users", ["id", "email", "password_hash", "full_name", "phone", "role", "token_version", "is_locked", "failed_login_count", "locked_until", "created_at"], True),
    ("zones", ["id", "code", "name", "center_lat", "center_lng"], True),
    ("attractions", ["id", "zone_id", "name", "category", "lat", "lng"], True),
    ("homestays", ["id", "zone_id", "host_id", "name", "slug", "lat", "lng", "approval_status", "avg_rating", "review_count"], True),
    ("room_types", ["id", "homestay_id", "name", "base_price", "max_guests", "amenities"], True),
    ("rooms", ["id", "room_type_id", "room_code", "is_active", "created_at"], True),
    ("pricing_rules", ["id", "zone_id", "rule_name", "priority", "start_date", "end_date", "multiplier"], True),
    ("experiences", ["id", "zone_id", "name", "price", "partner_name", "margin_rate", "is_active"], True),
    ("vouchers", ["id", "code", "discount_type", "discount_value", "min_order", "usage_limit", "used_count", "valid_from", "valid_to"], True),
    ("affiliates", ["id", "user_id", "code", "channel", "click_count"], True),
    ("bookings", [
        "id", "booking_code", "user_id", "homestay_id", "room_id", "voucher_id", "affiliate_id",
        "check_in", "check_out", "nights", "guests", "created_at",
        "room_revenue", "experience_revenue", "voucher_discount", "total_amount",
        "status", "hold_expires_at", "checked_in_at", "checked_out_at", "checked_in_by",
        "cancelled_at", "refund_rate", "refund_amount", "is_demo",
    ], True),
    ("room_locks", ["id", "room_id", "locked_by", "lock_date", "reason"], True),
    ("booking_nights", ["id", "booking_id", "room_id", "stay_date", "base_price", "factor", "night_price"], True),
    ("booking_experiences", ["id", "booking_id", "experience_id", "quantity", "unit_price", "subtotal", "margin_rate_snapshot", "platform_margin"], True),
    ("payments", ["id", "booking_id", "tx_id", "amount", "payment_method", "status", "hmac_verified", "webhook_timestamp", "paid_at"], True),
    ("payouts", ["id", "booking_id", "host_id", "payout_type", "base_room_amount", "commission_rate", "platform_commission", "host_amount", "status", "released_by", "released_at"], True),
    ("contracts", ["id", "booking_id", "contract_code", "payload_hash", "digital_signature", "qr_verify_token", "signed_at"], True),
    ("blog_posts", ["id", "author_id", "slug", "title", "meta_desc", "content", "view_count"], True),
    ("blog_post_homestays", ["blog_post_id", "homestay_id"], False),
    ("reviews", ["id", "booking_id", "user_id", "homestay_id", "rating", "comment", "created_at"], True),
    ("email_logs", ["id", "booking_id", "recipient_email", "email_type", "status", "sent_at"], True),
    ("tracking_events", ["id", "session_id", "user_id", "booking_id", "event_name", "utm_source", "utm_campaign", "device_type", "event_time", "is_demo"], True),
    ("security_logs", ["id", "event_type", "user_id", "role_snapshot", "ip_address", "target_resource", "detail", "created_at"], True),
]


def export_to_sql(dataset: dict[str, Any], sql_path: Path, batch_size: int = 500) -> None:
    """Xuất toàn bộ 23 bảng ra file SQL PostgreSQL 16 chuẩn (idempotent bằng TRUNCATE)."""
    sql_path.parent.mkdir(parents=True, exist_ok=True)
    tables = dataset["tables"]

    with sql_path.open("w", encoding="utf-8", newline="\n") as fp:
        fp.write("-- ============================================================================\n")
        fp.write("-- AnGiangStay Seed Data (23 Tables | 02 Quý 2026 + 20 Đơn Demo 12/2026)\n")
        fp.write(f"-- Generated deterministically by data-seed/seed_data.py (seed={RANDOM_SEED})\n")
        fp.write(f"-- Demo login password for all seeded accounts: {DEMO_PASSWORD_PLAIN}\n")
        fp.write("-- ============================================================================\n\n")
        fp.write("BEGIN;\n\n")
        fp.write("SET TIME ZONE 'Asia/Ho_Chi_Minh';\n\n")

        # Làm sạch dữ liệu cũ theo thứ tự ngược khóa ngoại
        all_table_names = ", ".join(name for name, _, _ in INSERT_ORDER)
        fp.write(f"TRUNCATE TABLE {all_table_names} RESTART IDENTITY CASCADE;\n\n")

        for table_name, cols, has_serial_id in INSERT_ORDER:
            rows = tables[table_name]
            if not rows:
                continue
            fp.write(f"-- {table_name} ({len(rows)} rows)\n")
            col_list = ", ".join(cols)
            for start in range(0, len(rows), batch_size):
                chunk = rows[start:start + batch_size]
                fp.write(f"INSERT INTO {table_name} ({col_list}) VALUES\n")
                value_lines = []
                for row in chunk:
                    vals = ", ".join(sql_val(row[c]) for c in cols)
                    value_lines.append(f"  ({vals})")
                fp.write(",\n".join(value_lines))
                fp.write(";\n")
            if has_serial_id:
                fp.write(
                    f"SELECT setval(pg_get_serial_sequence('{table_name}', 'id'), "
                    f"COALESCE((SELECT MAX(id) FROM {table_name}), 1), TRUE);\n"
                )
            fp.write("\n")

        fp.write("COMMIT;\n")


def load_sql_via_docker_or_psql(sql_path: Path, container: str = "angiangstay-postgres") -> None:
    """Nạp file SQL vào PostgreSQL qua docker exec hoặc psql cục bộ."""
    db_user = os.getenv("DB_USERNAME", "angiangstay")
    db_name = os.getenv("DB_NAME", "angiangstay")

    # Ưu tiên nạp qua docker container angiangstay-postgres (theo docker-compose.yml)
    cmd = ["docker", "exec", "-i", container, "psql", "-v", "ON_ERROR_STOP=1", "-U", db_user, "-d", db_name]
    with sql_path.open("rb") as fp:
        res = subprocess.run(cmd, stdin=fp, capture_output=True)
    if res.returncode != 0:
        err = res.stderr.decode("utf-8", errors="replace")
        raise RuntimeError(f"Không thể nạp SQL qua container '{container}':\n{err}")
    print(f"[OK] Đã nạp thành công {sql_path} vào PostgreSQL container '{container}' ({db_name}).")


def main() -> None:
    parser = argparse.ArgumentParser(description="Sinh dữ liệu 23 bảng cho AnGiangStay")
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=CURRENT_DIR / "output",
        help="Thư mục xuất seed_data.sql & seed_summary.json (mặc định: data-seed/output)",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=RANDOM_SEED,
        help="Random seed cố định để tái lập dữ liệu giống hệt nhau",
    )
    parser.add_argument(
        "--load-db",
        action="store_true",
        help="Nạp trực tiếp file seed_data.sql vào PostgreSQL Docker container sau khi sinh",
    )
    parser.add_argument(
        "--container",
        default="angiangstay-postgres",
        help="Tên Docker container PostgreSQL (mặc định: angiangstay-postgres)",
    )
    args = parser.parse_args()

    print("[1/3] Đang sinh dữ liệu 23 bảng theo business_rules.py...")
    dataset = generate_all_data(seed=args.seed)

    sql_path = args.output_dir / "seed_data.sql"
    summary_path = args.output_dir / "seed_summary.json"

    print(f"[2/3] Đang xuất file SQL PostgreSQL 16 -> {sql_path} ...")
    export_to_sql(dataset, sql_path)

    with summary_path.open("w", encoding="utf-8") as fp:
        json.dump(dataset["summary"], fp, ensure_ascii=False, indent=2)

    size_mb = sql_path.stat().st_size / (1024 * 1024)
    print(f"[3/3] Hoàn tất! File SQL: {sql_path} ({size_mb:.2f} MB)")
    print(f"      Thống kê: {summary_path}")
    print(json.dumps(dataset["summary"], ensure_ascii=False, indent=2))

    if args.load_db:
        load_sql_via_docker_or_psql(sql_path, container=args.container)


if __name__ == "__main__":
    main()
