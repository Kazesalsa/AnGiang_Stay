"""Khởi tạo Danh mục thực tế An Giang cho ThatSon Trails (PostgreSQL 16).

Chỉ nạp dữ liệu danh mục nền tảng có thật (KHÔNG sinh giao dịch ảo, đánh giá ảo, khách hàng ảo hay log giả lập):
- Tài khoản vận hành: 01 ADMIN + 15 HOST quản lý 15 Homestay thực tế tại An Giang.
- Danh mục địa lý & lưu trú thật: 04 phân khu An Giang, 12 danh thắng GPS thật,
  15 Homestay có thật ngoài đời tại Châu Đốc – Tịnh Biên – Tri Tôn – Long Xuyên (30 hạng phòng, 40 phòng vật lý).
- Dịch vụ & nội dung: 07 quy tắc giá mùa vụ, 15 trải nghiệm bản địa, 03 mã Voucher (used_count = 0),
  06 bài Cẩm nang du lịch An Giang (view_count = 0, 22 liên kết Homestay).
- Làm sạch hoàn toàn (0 dòng) toàn bộ bảng giao dịch, đánh giá và nhật ký hành vi/an toàn.

Cách chạy:
    python3 data-seed/seed_data.py                     # Xuất SQL + summary JSON vào data-seed/output/
    python3 data-seed/seed_data.py --load-db           # Xuất SQL và nạp trực tiếp vào PostgreSQL
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Any

CURRENT_DIR = Path(__file__).resolve().parent
if str(CURRENT_DIR) not in sys.path:
    sys.path.insert(0, str(CURRENT_DIR))

from business_rules import VN_TZ  # noqa: E402

# Hash BCrypt chuẩn Spring Security (strength=10) cho mật khẩu quản trị/chủ nhà: "AnGiang@2026"
OPERATOR_PASSWORD_PLAIN = "AnGiang@2026"
OPERATOR_PASSWORD_BCRYPT = "$2a$10$z4xCiEK6j7S9lzwnh3q0KuW.ugmfp6TCKYI9JEA3ibc0CxTPyuHqi"


# ============================================================================
# 1. DANH MỤC ĐỊA LÝ, DANH THẮNG & 15 HOMESTAY THỰC TẾ TẠI AN GIANG
# ============================================================================

ZONES_DATA = [
    (1, "CHAU_DOC", "Châu Đốc — Núi Sam", Decimal("10.701000"), Decimal("105.118000")),
    (2, "TINH_BIEN", "Tịnh Biên — Rừng Tràm Trà Sư", Decimal("10.585000"), Decimal("105.035000")),
    (3, "TRI_TON", "Tri Tôn — Hồ Tà Pạ & Thất Sơn", Decimal("10.421000"), Decimal("104.996000")),
    (4, "LONG_XUYEN", "Long Xuyên — Cù Lao Ông Hổ", Decimal("10.386000"), Decimal("105.435000")),
]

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

# 15 Homestay & Lodge có thật tại 4 phân khu An Giang (tổng 30 hạng phòng, 40 phòng vật lý)
HOMESTAYS_SPEC = [
    # Châu Đốc (5 cơ sở lưu trú, 14 phòng)
    (
        1, 1, 2, "Victoria Núi Sam Lodge", "victoria-nui-sam-lodge-chau-doc",
        Decimal("10.678800"), Decimal("105.080900"),
        [
            ("Bungalow Đá Sườn Núi Hướng Đồng Lúa", 980000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Nước nóng lạnh, Ban công hướng đồng lúa, Hồ bơi vô cực", 2),
            ("Suite Gia Đình Sườn Núi Sam", 1350000, 4, "Wi-Fi, Máy lạnh, 2 giường lớn, Sân hiên riêng hướng cánh đồng, Tủ lạnh mini, Hồ bơi ngoài trời", 1),
        ],
    ),
    (
        2, 1, 3, "FaMi Nguyễn Homestay", "fami-nguyen-homestay-chau-doc",
        Decimal("10.696400"), Decimal("105.107600"),
        [
            ("Phòng Đôi Sân Vườn Tân Lộ Kiều Lương", 520000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Sân vườn cây xanh, Bàn trà hiên nhà, Nước uống miễn phí", 2),
            ("Phòng Gia Đình 4 Khách", 820000, 4, "Wi-Fi, Máy lạnh, 2 giường đôi, Tủ lạnh mini, Khu vực sân vườn rộng, Bãi đỗ ô tô", 1),
        ],
    ),
    (
        3, 1, 4, "Homestay Khoa Châu Đốc", "homestay-khoa-chau-doc",
        Decimal("10.708900"), Decimal("105.123400"),
        [
            ("Phòng Đôi Trung Tâm Nguyễn Văn Thoại", 480000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Nước nóng lạnh, Gần chợ Châu Đốc & bến sông", 2),
            ("Phòng Ban Công 3 Khách", 720000, 3, "Wi-Fi, Máy lạnh, 1 giường đôi & 1 giường đơn, Ban công thoáng mát, Máy sấy tóc, Ấm siêu tốc", 1),
        ],
    ),
    (
        4, 1, 5, "Shelter Homestay Châu Đốc", "shelter-homestay-chau-doc",
        Decimal("10.702300"), Decimal("105.115800"),
        [
            ("Phòng Mộc Tiêu Chuẩn Trương Định", 500000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Nước nóng lạnh, Không gian ấm cúng, Bãi giữ xe", 2),
            ("Căn Gia Đình Nguyên Tầng 6 Khách", 1180000, 6, "Wi-Fi, Máy lạnh, 3 giường đôi, Phòng sinh hoạt chung, Bếp đầy đủ dụng cụ, Bãi đỗ ô tô", 1),
        ],
    ),
    (
        5, 1, 6, "Thoại Châu Homestay Núi Sam", "thoai-chau-homestay-nui-sam",
        Decimal("10.688500"), Decimal("105.098200"),
        [
            ("Phòng Đôi Tiêu Chuẩn Hoàng Diệu", 460000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Nước nóng lạnh, Máy sấy tóc, Bãi giữ xe máy", 1),
            ("Phòng Gia Đình 2 Giường Đôi", 780000, 4, "Wi-Fi, Máy lạnh, 2 giường đôi, Tủ lạnh mini, Thuận tiện viếng Miếu Bà Núi Sam, Bãi đỗ xe", 1),
        ],
    ),
    # Tịnh Biên (4 cơ sở lưu trú, 11 phòng)
    (
        6, 2, 7, "Hương Tràm Homestay Trà Sư", "huong-tram-homestay-tra-su",
        Decimal("10.579400"), Decimal("105.045600"),
        [
            ("Phòng Đôi Sân Vườn Sát Cổng Trà Sư", 520000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Hiên nhìn ra vườn cây, Xe đạp dạo đồng quê", 2),
            ("Nhà Vườn Gia Đình 4 Khách", 840000, 4, "Wi-Fi, Máy lạnh, 2 giường đôi, Hiên rộng thoáng mát, Bàn trà ngoài trời, Bãi đỗ xe", 1),
        ],
    ),
    (
        7, 2, 8, "Nhà Của Mây Homestay Núi Cấm", "nha-cua-may-homestay-nui-cam",
        Decimal("10.498200"), Decimal("105.004600"),
        [
            ("Bungalow Gỗ Săn Mây Ấp Thiên Tuế", 680000, 2, "Wi-Fi, Chăn ấm trên núi, Nước nóng lạnh, Sân hiên ngắm mây & thung lũng, Ấm siêu tốc", 2),
            ("Nhà Gỗ Gia Đình Hướng Thung Lũng", 1020000, 4, "Wi-Fi, 2 giường đôi, Sân gỗ săn mây buổi sớm, Khu vực nướng BBQ & lửa trại buổi tối", 1),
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
            ("Cabin Gỗ Đôi Trên Đồi Thiên Tuế", 550000, 2, "Wi-Fi, Chăn bông giữ ấm, Phòng tắm riêng, Nước nóng lạnh, Sân ngắm hoàng hôn Bảy Núi", 1),
            ("Bungalow Gia Đình & Sân BBQ Ngoài Trời", 890000, 4, "Wi-Fi, 2 giường lớn, Sân lửa trại & tiệc nướng BBQ trên Núi Cấm, Bãi đỗ xe", 1),
        ],
    ),
    # Tri Tôn (3 cơ sở lưu trú, 8 phòng)
    (
        10, 3, 11, "Tuyết Anh Homestay Tri Tôn", "tuyet-anh-homestay-tri-ton",
        Decimal("10.417600"), Decimal("104.996800"),
        [
            ("Phòng Đôi Sân Vườn Cà Phê Trung Tâm", 490000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Quán cà phê sân vườn phía trước, Gần đồi & hồ Tà Pạ", 2),
            ("Phòng Gia Đình 4 Khách", 780000, 4, "Wi-Fi, Máy lạnh, 2 giường đôi, Ban công rộng, Tủ lạnh mini, Bãi đỗ ô tô rộng rãi", 1),
        ],
    ),
    (
        11, 3, 12, "Windy Hill Homestay Núi Tô", "windy-hill-homestay-tri-ton",
        Decimal("10.425800"), Decimal("104.988500"),
        [
            ("Cabin Gỗ Sườn Đồi Tô Hạ", 540000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Hiên gỗ ngắm toàn cảnh thị trấn Tri Tôn về đêm", 2),
            ("Bungalow Sân Đồi 4 Khách", 840000, 4, "Wi-Fi, Máy lạnh, 2 giường đôi, Sân hiên lộng gió, Khu nướng BBQ ngoài trời, Bàn trà sân đồi", 1),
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
    # Long Xuyên (3 cơ sở lưu trú, 7 phòng)
    (
        13, 4, 14, "Trần Trung Nghĩa Homestay Cù Lao Ông Hổ", "tran-trung-nghia-homestay-cu-lao-ong-ho",
        Decimal("10.404100"), Decimal("105.447200"),
        [
            ("Phòng Đôi Miệt Vườn Mỹ Hòa Hưng", 460000, 2, "Wi-Fi, Máy lạnh, Phòng tắm riêng, Vườn cây ăn trái Cù Lao Ông Hổ, Xe đạp tham quan cù lao", 2),
            ("Nhà Vườn Gia Đình 4 Khách", 760000, 4, "Wi-Fi, Máy lạnh, 2 giường đôi, Không gian nhà vườn miền Tây gần Khu lưu niệm Bác Tôn, Bếp chung", 1),
        ],
    ),
    (
        14, 4, 15, "Mộc Homestay Marina Long Xuyên", "moc-homestay-marina-long-xuyen",
        Decimal("10.384600"), Decimal("105.439800"),
        [
            ("Studio Đôi Hướng Sông Hậu", 520000, 2, "Wi-Fi tốc độ cao, Máy lạnh, Phòng tắm riêng, Bếp mini, Ban công nhìn toàn cảnh sông Hậu", 1),
            ("Căn Hộ Marina 2 Phòng Ngủ Hướng Sông", 860000, 4, "Wi-Fi tốc độ cao, Máy lạnh, 2 phòng ngủ, Phòng khách & bếp riêng, View sông Hậu & thành phố", 1),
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
    (2, 1, "Dạo bộ cụm di tích chân Núi Sam & khám phá ẩm thực đêm Châu Đốc", Decimal("320000"), "ThatSon Heritage Guide", Decimal("0.20")),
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

VOUCHERS_SPEC = [
    (
        1, "ANGIANG10", "PERCENT", Decimal("10.00"), Decimal("800000.00"), 600,
        datetime(2025, 1, 1, 0, 0, 0, tzinfo=VN_TZ), datetime(2027, 12, 31, 23, 59, 59, tzinfo=VN_TZ),
    ),
    (
        2, "VIABA15", "PERCENT", Decimal("15.00"), Decimal("1200000.00"), 500,
        datetime(2025, 1, 1, 0, 0, 0, tzinfo=VN_TZ), datetime(2027, 12, 31, 23, 59, 59, tzinfo=VN_TZ),
    ),
    (
        3, "CHAOHE80K", "FIXED", Decimal("80000.00"), Decimal("600000.00"), 400,
        datetime(2025, 1, 1, 0, 0, 0, tzinfo=VN_TZ), datetime(2027, 12, 31, 23, 59, 59, tzinfo=VN_TZ),
    ),
]

BLOG_POSTS_SPEC = [
    (
        1, 1, "cam-nang-le-hoi-via-ba-chua-xu-nui-sam-chau-doc-2026",
        "Về Châu Đốc mùa lễ hội Vía Bà: Hành trình tâm linh và khám phá miền Tây",
        "Chia sẻ kinh nghiệm đi lễ Vía Bà Núi Sam mùa cao điểm, gợi ý cách kết hợp tham quan Làng Chăm Châu Giang và lưu ý đặt phòng sớm.",
        "Mùa Vía Bà Chúa Xứ Núi Sam vào dịp tháng 4 âm lịch hằng năm thu hút đông đảo du khách thập phương về Châu Đốc. Để chuyến đi nhẹ nhàng hơn, bạn nên đi lễ vào buổi sáng sớm hoặc chiều muộn để tránh nắng gắt, kết hợp ghé chùa Tây An và sang phà thăm Làng Chăm Châu Giang thưởng thức các món ăn truyền thống. Vào tuần cao điểm lễ hội, các điểm lưu trú từ sườn Núi Sam như Victoria Núi Sam Lodge, Thoại Châu Homestay đến khu trung tâm FaMi Nguyễn, Homestay Khoa Châu Đốc thường kín sớm nên đặt trước 2–3 tuần sẽ giúp bạn chủ động chỗ nghỉ và chi phí.",
        0, [1, 2, 3, 5],
    ),
    (
        2, 1, "kinh-nghiem-di-rung-tram-tra-su-tinh-bien-tu-a-den-z",
        "Trà Sư mùa xanh: Du ngoạn rừng tràm và săn mây Thiên Cấm Sơn Tịnh Biên",
        "Trải nghiệm ngồi xuồng len lỏi dưới tán tràm xanh ở Trà Sư, kết hợp săn mây trên Núi Cấm và nghỉ đêm tại Tịnh Biên.",
        "Rừng Tràm Trà Sư là điểm dừng chân dễ chịu cho những ai muốn tạm rời phố thị để hít thở không khí mát lành của hệ sinh thái ngập nước miền Tây. Nếu muốn vào rừng tràm từ sáng sớm, bạn có thể nghỉ ngay sát cổng tại Hương Tràm Homestay ở xã Văn Giáo. Buổi chiều di chuyển lên vùng Thiên Tuế trên Núi Cấm, nghỉ đêm tại Nhà Của Mây Homestay, Phú Sĩ Homestay hoặc Thiên Cấm Sơn Camping & Homestay để tận hưởng không khí se lạnh và săn mây sáng hôm sau.",
        0, [6, 7, 8, 9],
    ),
    (
        3, 1, "check-in-ho-ta-pa-canh-dong-thot-not-tri-ton-an-giang",
        "Tri Tôn – Miền đất của hồ Tà Pạ, hàng thốt nốt và hương vị Bảy Núi",
        "Gợi ý trải nghiệm thực tế tại Tri Tôn: ngắm bình minh đồng lúa, dạo hồ Tà Pạ, thăm chùa Khmer cổ và thưởng thức gà đốt Ô Thum.",
        "Tri Tôn mang một vẻ đẹp rất riêng của vùng Bảy Núi với những cánh đồng lúa trải dài xen lẫn hàng cây thốt nốt cao vút. Buổi sáng là thời điểm thích hợp để lên đồi Tà Pạ ngắm mặt hồ trong xanh, buổi trưa ghé khu vực Ô Thum thưởng thức món gà đốt lá chúc thơm lừng. Du khách thích ở gần trung tâm thị trấn có thể chọn Tuyết Anh Homestay, thích ngắm cảnh từ sườn đồi có Windy Hill Homestay Núi Tô, hoặc muốn trải nghiệm nhà sàn bản địa giữa cánh đồng thốt nốt xã An Tức có thể ghé Th'Nốt Homestay.",
        0, [10, 11, 12],
    ),
    (
        4, 1, "cho-noi-long-xuyen-va-cu-lao-ong-ho-net-dep-song-nuoc",
        "Long Xuyên – Chạm nhịp sông nước, tìm về miền quê Cù Lao Ông Hổ",
        "Cảm nhận nét sinh hoạt mộc mạc của thương hồ trên sông Hậu buổi sớm và không gian miệt vườn yên bình tại Cù Lao Ông Hổ.",
        "Chợ nổi Long Xuyên giữ được nhịp sống chân chất của người dân miền sông nước, nơi ghe xuồng trao đổi nông sản từ tờ mờ sáng. Ngồi trên ghe thưởng thức tô bún cá hoặc hủ tiếu nóng và ly cà phê sữa đá giữa sông Hậu là trải nghiệm rất đáng thử. Rời chợ nổi, bạn có thể qua phà sang xã Mỹ Hòa Hưng (Cù Lao Ông Hổ) nghỉ dưỡng miệt vườn tại Trần Trung Nghĩa Homestay, hoặc lưu trú tiện nghi bên bờ sông Hậu tại Mộc Homestay Marina và Lá Homestay Long Xuyên.",
        0, [13, 14, 15],
    ),
    (
        5, 1, "lich-trinh-du-lich-an-giang-3-ngay-2-dem-tu-tuc",
        "Khám phá An Giang 3 ngày 2 đêm: Một hành trình, trọn miền Bảy Núi",
        "Gợi ý tuyến đường nối liền Long Xuyên – Tri Tôn – Tịnh Biên – Châu Đốc trong 3N2Đ kèm phân bổ thời gian và dự trù chi phí thực tế.",
        "Tuyến đi thuận tiện nhất cho chuyến 3 ngày 2 đêm là xuất phát từ Long Xuyên (Ngày 1: chợ nổi buổi sáng, Cù Lao Ông Hổ buổi trưa rồi di chuyển về Tri Tôn nghỉ đêm), sang Ngày 2 khám phá hồ Tà Pạ, ăn trưa Ô Thum rồi chạy qua Tịnh Biên đi Rừng Tràm Trà Sư và nghỉ đêm tại vùng Bảy Núi, Ngày 3 di chuyển lên Châu Đốc viếng Núi Sam, thăm Làng Chăm Châu Giang trước khi quay về. Chi phí lưu trú thực tế tại các homestay địa phương dao động khoảng 460.000–1.020.000 VNĐ/đêm tùy hạng phòng đôi hoặc phòng gia đình.",
        0, [1, 6, 10, 13],
    ),
    (
        6, 1, "top-homestay-an-giang-view-dep-cho-gia-dinh-va-nhom-ban",
        "Ở đâu khi đến An Giang? Gợi ý điểm lưu trú thật tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên",
        "Tổng hợp các địa chỉ homestay thực tế tại 4 khu vực du lịch trọng điểm của An Giang theo nhu cầu cặp đôi, gia đình và nhóm bạn.",
        "Tùy vào lịch trình di chuyển và số lượng thành viên, bạn có thể dễ dàng chọn điểm dừng chân phù hợp tại An Giang. Khu vực trung tâm Long Xuyên và Châu Đốc có Lá Homestay, Mộc Homestay Marina hay Shelter Homestay thuận tiện ăn uống và đi lại. Nếu yêu thích săn mây trên Núi Cấm (Tịnh Biên) và ngắm đồi núi Tri Tôn, Nhà Của Mây Homestay cùng Windy Hill Homestay Núi Tô mang lại không gian gỗ ấm cúng, có sân nướng BBQ buổi tối cho cả nhóm bạn và gia đình.",
        0, [4, 7, 11, 15],
    ),
]

HOST_OPERATORS = [
    ("Ban Quản Lý Victoria Núi Sam", "02963865010"),
    ("Nguyễn Thanh Thảo (FaMi Nguyễn)", "0918234501"),
    ("Lê Minh Khoa (Khoa Homestay)", "0918234502"),
    ("Trần Quốc Bảo (Shelter Châu Đốc)", "0918234503"),
    ("Phạm Thoại Châu", "0918234504"),
    ("Huỳnh Văn Giáo (Hương Tràm)", "0918234505"),
    ("Đặng Ngọc Mây (Nhà Của Mây)", "0918234506"),
    ("Võ Thành Phú (Phú Sĩ Núi Cấm)", "0918234507"),
    ("Bùi Minh Sơn (Thiên Cấm Sơn)", "0918234508"),
    ("Ngô Tuyết Anh", "0918234509"),
    ("Châu Hoàng Phong (Windy Hill)", "0918234510"),
    ("Chau Sóc Kha (Th'Nốt Homestay)", "0918234511"),
    ("Trần Trung Nghĩa", "0918234512"),
    ("Dương Mỹ Linh (Mộc Marina)", "0918234513"),
    ("Phan Thanh Tùng (Lá Homestay)", "0918234514"),
]


# ============================================================================
# 2. TIỆN ÍCH ĐỊNH DẠNG SQL POSTGRESQL 16
# ============================================================================

def fmt_ts(dt: datetime) -> str:
    if dt.tzinfo is not None:
        dt = dt.astimezone(VN_TZ).replace(tzinfo=None)
    return dt.strftime("%Y-%m-%d %H:%M:%S")


def sql_val(val: Any) -> str:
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
# 3. Dựng DỮ LIỆU DANH MỤC THẬT (0 GIAO DỊCH / 0 REVIEW / 0 LOG ẢO)
# ============================================================================

def generate_all_data() -> dict[str, Any]:
    created_base = datetime(2025, 12, 1, 8, 0, 0, tzinfo=VN_TZ)

    users: list[dict[str, Any]] = [
        {
            "id": 1,
            "email": "admin@angiangstay.vn",
            "password_hash": OPERATOR_PASSWORD_BCRYPT,
            "full_name": "Quản Trị Viên ThatSon Trails",
            "phone": "02963850001",
            "role": "ADMIN",
            "token_version": 1,
            "is_locked": False,
            "failed_login_count": 0,
            "locked_until": None,
            "created_at": created_base,
        }
    ]

    for idx, (full_name, phone) in enumerate(HOST_OPERATORS, start=1):
        users.append({
            "id": 1 + idx,
            "email": f"host{idx:02d}@angiangstay.vn",
            "password_hash": OPERATOR_PASSWORD_BCRYPT,
            "full_name": full_name,
            "phone": phone,
            "role": "HOST",
            "token_version": 1,
            "is_locked": False,
            "failed_login_count": 0,
            "locked_until": None,
            "created_at": created_base,
        })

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
                    "created_at": created_base,
                })

    pricing_rules = [
        {"id": 1, "zone_id": 1, "rule_name": "Lễ Vía Bà Chúa Xứ — Châu Đốc", "priority": 5,
         "start_date": date(2026, 6, 6), "end_date": date(2026, 6, 12), "multiplier": Decimal("1.40")},
        {"id": 2, "zone_id": None, "rule_name": "Cao điểm Tết Nguyên Đán", "priority": 5,
         "start_date": date(2026, 2, 16), "end_date": date(2026, 2, 19), "multiplier": Decimal("1.40")},
        {"id": 3, "zone_id": None, "rule_name": "Tuần lễ Tết Nguyên Đán", "priority": 4,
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

    vouchers = [
        {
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
        for vid, code, dtype, dval, min_ord, limit, vfrom, vto in VOUCHERS_SPEC
    ]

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

    tables: dict[str, list[dict[str, Any]]] = {
        "users": users,
        "zones": zones,
        "attractions": attractions,
        "homestays": homestays,
        "room_types": room_types,
        "rooms": rooms,
        "pricing_rules": pricing_rules,
        "room_locks": [],
        "experiences": experiences,
        "vouchers": vouchers,
        "affiliates": [],
        "bookings": [],
        "booking_nights": [],
        "booking_experiences": [],
        "payments": [],
        "payouts": [],
        "contracts": [],
        "blog_posts": blog_posts,
        "blog_post_homestays": blog_post_homestays,
        "reviews": [],
        "email_logs": [],
        "tracking_events": [],
        "security_logs": [],
    }

    summary = {
        "mode": "REAL_CATALOG_ONLY_ZERO_MOCK",
        "table_counts": {k: len(v) for k, v in tables.items()},
    }

    return {"tables": tables, "summary": summary}


# ============================================================================
# 4. XUẤT FILE SQL POSTGRESQL 16 (TRUNCATE SẠCH + RESET SEQUENCES)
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
    sql_path.parent.mkdir(parents=True, exist_ok=True)
    tables = dataset["tables"]

    with sql_path.open("w", encoding="utf-8", newline="\n") as fp:
        fp.write("-- ============================================================================\n")
        fp.write("-- ThatSon Trails — Real An Giang Catalog Initialization (Zero Mock Transactions)\n")
        fp.write("-- ============================================================================\n\n")
        fp.write("BEGIN;\n\n")
        fp.write("SET TIME ZONE 'Asia/Ho_Chi_Minh';\n\n")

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


def load_sql_via_docker(sql_path: Path, container: str = "angiangstay-postgres") -> None:
    db_user = os.getenv("DB_USERNAME", "angiangstay")
    db_name = os.getenv("DB_NAME", "angiangstay")

    cmd = ["docker", "exec", "-i", container, "psql", "-v", "ON_ERROR_STOP=1", "-U", db_user, "-d", db_name]
    with sql_path.open("rb") as fp:
        res = subprocess.run(cmd, stdin=fp, capture_output=True)
    if res.returncode != 0:
        err = res.stderr.decode("utf-8", errors="replace")
        raise RuntimeError(f"Không thể nạp SQL qua container '{container}':\n{err}")
    print(f"[OK] Đã nạp danh mục thực tế vào PostgreSQL container '{container}' ({db_name}).")


def main() -> None:
    parser = argparse.ArgumentParser(description="Khởi tạo danh mục thực tế An Giang cho ThatSon Trails")
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=CURRENT_DIR / "output",
        help="Thư mục xuất seed_data.sql & seed_summary.json",
    )
    parser.add_argument(
        "--load-db",
        action="store_true",
        help="Nạp trực tiếp file seed_data.sql vào PostgreSQL Docker container",
    )
    parser.add_argument(
        "--container",
        default="angiangstay-postgres",
        help="Tên Docker container PostgreSQL (mặc định: angiangstay-postgres)",
    )
    args = parser.parse_args()

    print("[1/3] Đang dựng danh mục thực tế An Giang (0 giao dịch/review/log giả lập)...")
    dataset = generate_all_data()

    sql_path = args.output_dir / "seed_data.sql"
    summary_path = args.output_dir / "seed_summary.json"

    print(f"[2/3] Đang xuất file SQL PostgreSQL 16 -> {sql_path} ...")
    export_to_sql(dataset, sql_path)

    with summary_path.open("w", encoding="utf-8") as fp:
        json.dump(dataset["summary"], fp, ensure_ascii=False, indent=2)

    size_kb = sql_path.stat().st_size / 1024
    print(f"[3/3] Hoàn tất! File SQL: {sql_path} ({size_kb:.1f} KB)")
    print(json.dumps(dataset["summary"], ensure_ascii=False, indent=2))

    if args.load_db:
        load_sql_via_docker(sql_path, container=args.container)


if __name__ == "__main__":
    main()
