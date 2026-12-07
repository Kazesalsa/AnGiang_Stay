# AnGiangStay / ThatSonLocal — Nền tảng TMĐT Đặt phòng Homestay & Trải nghiệm Du lịch Bản địa An Giang

Dự án cuối kỳ môn **Thương mại điện tử (`ECOM430984`)**.
- **Mô hình:** O2O (Online-to-Offline) kết hợp Marketplace đa bên (B2B2C).
- **03 Role hệ thống:** `CUSTOMER`, `HOST` *(tự vận hành cả Check-in/Check-out, không tách Lễ tân)*, `ADMIN`.
- **04 Phân khu An Giang:** `CHAU_DOC`, `TINH_BIEN`, `TRI_TON`, `LONG_XUYEN` (15 Homestay, 40 phòng vật lý, 15 trải nghiệm bản địa).

## Cấu trúc thư mục

```text
TMDT/
├── backend/            # (SV1) Java Spring Boot 3 (Maven + Dockerfile) + PostgreSQL + WebSocket + QR
├── frontend/           # (SV2) Frontend UI/UX + SEO + Leaflet OSM + Tracking SDK + ECharts Dashboard
├── data-seed/          # (SV3) Script sinh dữ liệu 02 quý (01/01–30/06/2026) + 20 đơn demo (12/2026)
├── deploy/aws/         # Cấu hình deploy lên AWS (EC2 Docker Compose + Nginx hỗ trợ WebSocket & Healthcheck)
├── docs/               # Tài liệu ERD, API Contract, Kịch bản Demo 7 bước
└── docker-compose.yml  # Local: PostgreSQL 16 (hỗ trợ btree_gist)
```

## Chạy nhanh môi trường Local

1. Khởi động PostgreSQL 16:
   ```bash
   # Nếu đã cài docker-compose plugin:
   docker compose up -d

   # Hoặc chạy trực tiếp bằng docker:
   docker run -d --name angiangstay-postgres --restart unless-stopped \
     -e POSTGRES_DB=angiangstay -e POSTGRES_USER=angiangstay \
     -e POSTGRES_PASSWORD=angiangstay_dev_password -e TZ=Asia/Ho_Chi_Minh \
     -p 5432:5432 -v angiangstay_postgres_data:/var/lib/postgresql/data \
     postgres:16-alpine
   ```
2. Sao chép file cấu hình môi trường và điền thông tin SMTP (`MAIL_HOST`, `MAIL_USERNAME`, `MAIL_PASSWORD`):
   ```bash
   cp backend/.env.example backend/.env
   ```
3. Chạy Backend Spring Boot:
   ```bash
   cd backend
   mvn spring-boot:run
   ```
4. Xem tài liệu API (Swagger UI): `http://localhost:8080/swagger-ui.html`
