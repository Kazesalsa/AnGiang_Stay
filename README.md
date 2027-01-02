# ThatSon Trails — Nền tảng TMĐT Đặt phòng Homestay & Trải nghiệm Du lịch Bản địa An Giang

> 🌐 **Live Production (HTTPS):** https://thatsontrails.duckdns.org  
> 📖 **Tài liệu triển khai SEO & IndexNow:** [docs/seo-guide.md](docs/seo-guide.md)

Dự án cuối kỳ môn **Thương mại điện tử (`ECOM430984`)**.
- **Mô hình:** O2O (Online-to-Offline) kết hợp Marketplace đa bên (B2B2C).
- **03 Role hệ thống:** `CUSTOMER`, `HOST` *(tự vận hành Check-in/Check-out)*, `ADMIN`.
- **04 Phân khu An Giang:** `CHAU_DOC`, `TINH_BIEN`, `TRI_TON`, `LONG_XUYEN` (15 Homestay, 40 phòng vật lý, 15 trải nghiệm bản địa).

## Cấu trúc thư mục

```text
TMDT/
├── backend/            # Java 17 + Spring Boot 3.4 + PostgreSQL 16 + Flyway + PayOS VietQR + SMTP
├── frontend/           # Next.js 15 (App Router, Standalone) + Tailwind v4 + Leaflet OSM + Apache ECharts BI
├── data-seed/          # Khởi tạo danh mục thực tế An Giang (4 phân khu, 12 danh thắng, 15 Homestay thật)
├── deploy/aws/         # Trọn bộ Docker Compose Production trên AWS EC2 (Postgres + Backend + Frontend + Nginx)
├── docs/               # Tài liệu ERD, Class Diagram, Use Case, KPI Dictionary
└── docker-compose.yml  # Local: PostgreSQL 16
```

## 1. Chạy môi trường Local

1. Khởi động PostgreSQL 16 & khởi tạo danh mục An Giang:
   ```bash
   docker compose up -d
   python3 data-seed/seed_data.py --load-db
   ```
2. Cấu hình và chạy Backend Spring Boot:
   ```bash
   cp backend/.env.example backend/.env
   cd backend && mvn spring-boot:run
   ```
3. Chạy Frontend Next.js:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## 2. Deploy trọn bộ lên AWS EC2 (Docker Compose)

Kiến trúc Production chạy 4 container trên cùng mạng nội bộ `thatson-net` (chỉ mở cổng `80`/`443` qua Nginx, PostgreSQL khóa nội bộ):
- **`thatson-nginx`**: Reverse Proxy cổng `80` (điều phối `/` → Next.js Frontend, `/api/` & `/ws/` → Spring Boot Backend, bật Gzip & Cache ảnh).
- **`thatson-frontend`**: Next.js 15 Standalone SSR (`INTERNAL_API_URL=http://backend:8080`).
- **`thatson-backend`**: Spring Boot 3.4 (`SPRING_PROFILES_ACTIVE=prod`, tự chạy Flyway `V1`–`V4`).
- **`thatson-postgres`**: PostgreSQL 16 Alpine + persistent volume `postgres_prod_data`.

### Các bước triển khai trên AWS EC2 (Ubuntu 22.04 / 24.04)

```bash
# 1. Mở Inbound Security Group trên AWS EC2: TCP 22 (SSH), TCP 80 (HTTP), TCP 443 (HTTPS)

# 2. Clone source & tạo file biến môi trường production
git clone https://github.com/Kazesalsa/AnGiang_Stay.git
cd AnGiang_Stay
cp deploy/aws/.env.prod.example deploy/aws/.env.prod
nano deploy/aws/.env.prod   # Điền IP public EC2 (hoặc domain), DB_PASSWORD, JWT_SECRET, PAYOS_*, MAIL_*

# 3. Khởi chạy toàn bộ hệ thống + nạp dữ liệu khởi tạo lần đầu (--seed)
chmod +x deploy/aws/deploy-ec2.sh
./deploy/aws/deploy-ec2.sh --seed

# (Các lần cập nhật code sau chỉ cần chạy lại không kèm --seed):
./deploy/aws/deploy-ec2.sh
```
