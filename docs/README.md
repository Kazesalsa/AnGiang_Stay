# Tài liệu thiết kế hệ thống (Docs)

Cấu trúc thư mục tài liệu chuẩn của dự án **AnGiangStay** (mỗi sơ đồ giữ gọn **02 định dạng**: ảnh `.png` để hiển thị trực tiếp trên GitHub/báo cáo và file nguồn chỉnh sửa `.puml`/`.drawio`):

```text
docs/
├── README.md                    # Chỉ mục tài liệu thiết kế
├── usecase-diagram.md           # Đặc tả Use Case Diagram (23 UC, 03 Role)
├── class-diagram.md             # Đặc tả Class Diagram (28 lớp + 7 enum, 03 Role)
├── erd.md                       # Đặc tả ERD (23 bảng, 03 Role, Crow's Foot)
├── kpi-dictionary.md            # Từ điển Công thức Nghiệp vụ, Escrow 85/15 & KPI BI
├── api-contract.md              # (OpenAPI / Postman Collection)
├── demo-script.md               # (Kịch bản Demo 07 bước & Checklist kiểm thử bảo mật)
└── diagrams/
    ├── usecase-diagram.puml     # Nguồn PlantUML — Use Case Diagram (23 UC)
    ├── usecase-diagram.png      # Ảnh PNG — Use Case Diagram (23 UC)
    ├── class-diagram.puml       # Nguồn PlantUML — Class Diagram (bản Full)
    ├── class-diagram.png        # Ảnh PNG — Class Diagram (bản Full)
    ├── erd-diagram.drawio       # Nguồn Draw.io — ERD (23 bảng)
    ├── erd-diagram.dbml         # Mã nguồn DBML (dbdiagram.io) — ERD (23 bảng)
    └── erd-diagram.png          # Ảnh PNG — ERD (23 bảng)
```

## Bộ 03 sơ đồ thiết kế đã hoàn thiện
| Sơ đồ | Tài liệu Markdown | File nguồn (chỉnh sửa) | Ảnh PNG (xem nhanh / báo cáo) |
|---|---|---|---|
| **Use Case Diagram (23 UC)** | [`usecase-diagram.md`](./usecase-diagram.md) | [`diagrams/usecase-diagram.puml`](./diagrams/usecase-diagram.puml) | [`diagrams/usecase-diagram.png`](./diagrams/usecase-diagram.png) |
| **Class Diagram (28 lớp + 7 enum)** | [`class-diagram.md`](./class-diagram.md) | [`diagrams/class-diagram.puml`](./diagrams/class-diagram.puml) | [`diagrams/class-diagram.png`](./diagrams/class-diagram.png) |
| **ERD (23 bảng)** | [`erd.md`](./erd.md) | [`diagrams/erd-diagram.drawio`](./diagrams/erd-diagram.drawio) | [`diagrams/erd-diagram.png`](./diagrams/erd-diagram.png) |

> **Lưu ý:** Các file SQL vật lý tạo bảng (`V2`), trigger/Haversine (`V3`) và 05 SQL Views BI chuẩn hóa (`V4`) đặt tại [`backend/src/main/resources/db/migration/`](../backend/src/main/resources/db/migration/) để Flyway tự động chạy khi khởi động Spring Boot. Bộ script sinh & kiểm định dữ liệu nằm tại [`data-seed/`](../data-seed/README.md).
