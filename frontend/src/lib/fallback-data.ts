import type {
  Attraction,
  BlogPost,
  Experience,
  HomestayDetail,
  HomestaySummary,
  Review,
  Voucher,
  Zone,
} from "@/types/api";

// Dữ liệu dự phòng khớp đúng danh mục seed_data.py để giao diện vẫn hiển thị trọn vẹn
// khi xem trước UI mà chưa khởi động Backend Spring Boot.

export const FALLBACK_ZONES: Zone[] = [
  { id: 1, code: "CHAU_DOC", name: "Châu Đốc — Núi Sam", centerLat: 10.701, centerLng: 105.118 },
  { id: 2, code: "TINH_BIEN", name: "Tịnh Biên — Rừng Tràm Trà Sư", centerLat: 10.585, centerLng: 105.035 },
  { id: 3, code: "TRI_TON", name: "Tri Tôn — Hồ Tà Pạ & Thất Sơn", centerLat: 10.421, centerLng: 104.996 },
  { id: 4, code: "LONG_XUYEN", name: "Long Xuyên — Cù Lao Ông Hổ", centerLat: 10.386, centerLng: 105.435 },
];

export const FALLBACK_ATTRACTIONS: Attraction[] = [
  { id: 1, zoneId: 1, zoneCode: "CHAU_DOC", zoneName: "Châu Đốc — Núi Sam", name: "Miếu Bà Chúa Xứ Núi Sam", category: "Tâm linh", lat: 10.6805, lng: 105.0837 },
  { id: 2, zoneId: 1, zoneCode: "CHAU_DOC", zoneName: "Châu Đốc — Núi Sam", name: "Chùa Tây An Cổ Tự", category: "Tâm linh", lat: 10.6812, lng: 105.0846 },
  { id: 3, zoneId: 1, zoneCode: "CHAU_DOC", zoneName: "Châu Đốc — Núi Sam", name: "Làng Chăm Châu Giang", category: "Văn hóa", lat: 10.7138, lng: 105.1292 },
  { id: 4, zoneId: 2, zoneCode: "TINH_BIEN", zoneName: "Tịnh Biên — Rừng Tràm Trà Sư", name: "Rừng Tràm Trà Sư", category: "Sinh thái", lat: 10.5818, lng: 105.0525 },
  { id: 5, zoneId: 2, zoneCode: "TINH_BIEN", zoneName: "Tịnh Biên — Rừng Tràm Trà Sư", name: "Núi Cấm (Thiên Cấm Sơn)", category: "Thiên nhiên", lat: 10.4956, lng: 105.0018 },
  { id: 6, zoneId: 2, zoneCode: "TINH_BIEN", zoneName: "Tịnh Biên — Rừng Tràm Trà Sư", name: "Chùa Vạn Linh Núi Cấm", category: "Tâm linh", lat: 10.4972, lng: 105.0031 },
  { id: 7, zoneId: 3, zoneCode: "TRI_TON", zoneName: "Tri Tôn — Hồ Tà Pạ & Thất Sơn", name: "Hồ Tà Pạ", category: "Thiên nhiên", lat: 10.4175, lng: 104.9889 },
  { id: 8, zoneId: 3, zoneCode: "TRI_TON", zoneName: "Tri Tôn — Hồ Tà Pạ & Thất Sơn", name: "Cánh Đồng Thốt Nốt Trái Tim", category: "Check-in", lat: 10.4352, lng: 104.9804 },
  { id: 9, zoneId: 3, zoneCode: "TRI_TON", zoneName: "Tri Tôn — Hồ Tà Pạ & Thất Sơn", name: "Hồ Ô Thum", category: "Ẩm thực", lat: 10.4021, lng: 104.9623 },
  { id: 10, zoneId: 4, zoneCode: "LONG_XUYEN", zoneName: "Long Xuyên — Cù Lao Ông Hổ", name: "Khu lưu niệm Bác Tôn — Cù lao Ông Hổ", category: "Di tích", lat: 10.4055, lng: 105.4481 },
  { id: 11, zoneId: 4, zoneCode: "LONG_XUYEN", zoneName: "Long Xuyên — Cù Lao Ông Hổ", name: "Chợ Nổi Long Xuyên", category: "Văn hóa", lat: 10.3812, lng: 105.4424 },
  { id: 12, zoneId: 4, zoneCode: "LONG_XUYEN", zoneName: "Long Xuyên — Cù Lao Ông Hổ", name: "Bến Phà Ô Môi — Sông Hậu", category: "Thiên nhiên", lat: 10.3915, lng: 105.4398 },
];

export const FALLBACK_HOMESTAYS: HomestaySummary[] = [
  {
    id: 1,
    name: "Núi Sam Heritage Homestay",
    slug: "nui-sam-heritage-chau-doc",
    zoneId: 1,
    zoneCode: "CHAU_DOC",
    zoneName: "Châu Đốc — Núi Sam",
    hostId: 2,
    hostName: "Nguyễn Văn Thành",
    lat: 10.6821,
    lng: 105.0859,
    approvalStatus: "APPROVED",
    avgRating: 4.9,
    reviewCount: 48,
    minBasePrice: 600000,
    maxGuests: 4,
    totalActiveRooms: 2,
    availableRoomCount: 2,
  },
  {
    id: 6,
    name: "Trà Sư Green Retreat",
    slug: "tra-su-eco-lodge-tinh-bien",
    zoneId: 2,
    zoneCode: "TINH_BIEN",
    zoneName: "Tịnh Biên — Rừng Tràm Trà Sư",
    hostId: 3,
    hostName: "Trần Thị Minh Thư",
    lat: 10.5798,
    lng: 105.0442,
    approvalStatus: "APPROVED",
    avgRating: 4.85,
    reviewCount: 62,
    minBasePrice: 650000,
    maxGuests: 4,
    totalActiveRooms: 3,
    availableRoomCount: 3,
  },
  {
    id: 7,
    name: "Mây Ngàn Mountain Lodge",
    slug: "thien-cam-son-mountain-house-tinh-bien",
    zoneId: 2,
    zoneCode: "TINH_BIEN",
    zoneName: "Tịnh Biên — Rừng Tràm Trà Sư",
    hostId: 3,
    hostName: "Trần Thị Minh Thư",
    lat: 10.5024,
    lng: 105.0081,
    approvalStatus: "APPROVED",
    avgRating: 4.88,
    reviewCount: 39,
    minBasePrice: 680000,
    maxGuests: 4,
    totalActiveRooms: 3,
    availableRoomCount: 2,
  },
  {
    id: 10,
    name: "Tà Pạ Ricefield Retreat",
    slug: "ta-pa-ricefield-tri-ton",
    zoneId: 3,
    zoneCode: "TRI_TON",
    zoneName: "Tri Tôn — Hồ Tà Pạ & Thất Sơn",
    hostId: 4,
    hostName: "Chau Sóc Khane",
    lat: 10.4189,
    lng: 104.9912,
    approvalStatus: "APPROVED",
    avgRating: 4.92,
    reviewCount: 54,
    minBasePrice: 560000,
    maxGuests: 4,
    totalActiveRooms: 3,
    availableRoomCount: 3,
  },
  {
    id: 11,
    name: "Sunset Thốt Nốt Cabin",
    slug: "thot-not-sunset-cabin-tri-ton",
    zoneId: 3,
    zoneCode: "TRI_TON",
    zoneName: "Tri Tôn — Hồ Tà Pạ & Thất Sơn",
    hostId: 4,
    hostName: "Chau Sóc Khane",
    lat: 10.4335,
    lng: 104.9821,
    approvalStatus: "APPROVED",
    avgRating: 4.8,
    reviewCount: 31,
    minBasePrice: 520000,
    maxGuests: 4,
    totalActiveRooms: 3,
    availableRoomCount: 2,
  },
  {
    id: 13,
    name: "Ông Hổ Orchard Riverside",
    slug: "cu-lao-ong-ho-riverside-long-xuyen",
    zoneId: 4,
    zoneCode: "LONG_XUYEN",
    zoneName: "Long Xuyên — Cù Lao Ông Hổ",
    hostId: 5,
    hostName: "Lê Hoàng Phúc",
    lat: 10.4028,
    lng: 105.4462,
    approvalStatus: "APPROVED",
    avgRating: 4.82,
    reviewCount: 41,
    minBasePrice: 480000,
    maxGuests: 4,
    totalActiveRooms: 3,
    availableRoomCount: 3,
  },
];

export const FALLBACK_EXPERIENCES: Experience[] = [
  { id: 1, zoneId: 2, zoneCode: "TINH_BIEN", zoneName: "Tịnh Biên — Rừng Tràm Trà Sư", name: "Chèo xuồng ba lá xuyên Rừng Tràm Trà Sư", price: 180000, partnerName: "HTX Du lịch Sinh thái Trà Sư", isActive: true },
  { id: 2, zoneId: 1, zoneCode: "CHAU_DOC", zoneName: "Châu Đốc — Núi Sam", name: "Tour ẩm thực Chợ đêm Châu Đốc & Bún cá", price: 220000, partnerName: "Châu Đốc Local Food", isActive: true },
  { id: 3, zoneId: 3, zoneCode: "TRI_TON", zoneName: "Tri Tôn — Hồ Tà Pạ & Thất Sơn", name: "Săn hoàng hôn đồng thốt nốt & Gà đốt lá chúc Ô Thum", price: 320000, partnerName: "Phum Sóc Tri Tôn Guide", isActive: true },
  { id: 4, zoneId: 4, zoneCode: "LONG_XUYEN", zoneName: "Long Xuyên — Cù Lao Ông Hổ", name: "Đi xuồng bình minh Chợ Nổi Long Xuyên & hái trái cây", price: 250000, partnerName: "Bến Đò Cù Lao Ông Hổ", isActive: true },
  { id: 5, zoneId: 1, zoneCode: "CHAU_DOC", zoneName: "Châu Đốc — Núi Sam", name: "Trải nghiệm dệt thổ cẩm & văn hóa Làng Chăm Châu Giang", price: 190000, partnerName: "Làng Nghề Chăm Châu Giang", isActive: true },
  { id: 6, zoneId: 2, zoneCode: "TINH_BIEN", zoneName: "Tịnh Biên — Rừng Tràm Trà Sư", name: "Săn mây bình minh Thiên Cấm Sơn & thưởng trà thảo mộc", price: 290000, partnerName: "Núi Cấm Trekking Club", isActive: true },
];

export const FALLBACK_VOUCHERS: Voucher[] = [
  { id: 1, code: "ANGIANG10", discountType: "PERCENT", discountValue: 10, minOrder: 500000, usageLimit: 200, usedCount: 64, remainingQuota: 136, validFrom: "2026-01-01T00:00:00", validTo: "2026-12-31T23:59:59", active: true },
  { id: 2, code: "THATSON100K", discountType: "FIXED", discountValue: 100000, minOrder: 800000, usageLimit: 150, usedCount: 41, remainingQuota: 109, validFrom: "2026-01-01T00:00:00", validTo: "2026-12-31T23:59:59", active: true },
  { id: 3, code: "VIABA2026", discountType: "PERCENT", discountValue: 15, minOrder: 1200000, usageLimit: 100, usedCount: 28, remainingQuota: 72, validFrom: "2026-01-01T00:00:00", validTo: "2026-12-31T23:59:59", active: true },
];

export const FALLBACK_BLOGS: BlogPost[] = [
  {
    id: 1,
    slug: "kinh-nghiem-du-lich-rung-tram-tra-su-mua-nuoc-noi",
    title: "Kinh nghiệm du lịch Rừng Tràm Trà Sư mùa nước nổi trọn vẹn 2 ngày 1 đêm",
    metaDesc: "Hướng dẫn chi tiết lịch trình khám phá Rừng Tràm Trà Sư, giờ đi xuồng đẹp nhất và gợi ý homestay sinh thái gần cổng rừng.",
    content:
      "Rừng Tràm Trà Sư (Tịnh Biên) là điểm đến biểu tượng của du lịch sinh thái An Giang. Thời điểm đẹp nhất để đi xuồng ba lá xuyên thảm bèo cám xanh mướt là từ 7:00 đến 9:30 sáng khi nắng xiên nhẹ qua tán tràm.\n\nĐể tránh phải di chuyển xa trong ngày, bạn nên lưu trú ngay tại các homestay miệt vườn quanh Tịnh Biên và kết hợp lên Thiên Cấm Sơn săn mây vào sáng hôm sau.",
    authorName: "Ban biên tập AnGiangStay",
    viewCount: 1420,
    recommendedHomestays: [
      { id: 6, name: "Trà Sư Green Retreat", slug: "tra-su-eco-lodge-tinh-bien", zoneCode: "TINH_BIEN", zoneName: "Tịnh Biên — Rừng Tràm Trà Sư", avgRating: 4.85, reviewCount: 62 },
      { id: 7, name: "Mây Ngàn Mountain Lodge", slug: "thien-cam-son-mountain-house-tinh-bien", zoneCode: "TINH_BIEN", zoneName: "Tịnh Biên — Rừng Tràm Trà Sư", avgRating: 4.88, reviewCount: 39 },
    ],
  },
  {
    id: 2,
    slug: "cam-nang-hanh-huong-via-ba-chua-xu-nui-sam",
    title: "Cẩm nang hành hương Vía Bà Chúa Xứ Núi Sam & lưu trú gần trung tâm Châu Đốc",
    metaDesc: "Chia sẻ kinh nghiệm đi lễ Miếu Bà Chúa Xứ, tham quan Chùa Tây An, Làng Chăm Châu Giang và cách đặt phòng sớm tránh hết phòng mùa lễ.",
    content:
      "Lễ hội Vía Bà Chúa Xứ Núi Sam diễn ra sôi động nhất vào tháng 4 âm lịch (tháng 6 dương lịch) và dịp đầu xuân Tết Nguyên Đán. Lượng khách đổ về Châu Đốc tăng mạnh khiến công suất phòng đạt 85–95%.\n\nBạn nên đặt phòng sớm tối thiểu 7–14 ngày, chọn các homestay có lịch trống real-time và xác nhận thanh toán VietQR tức thì để đảm bảo giữ chỗ.",
    authorName: "Ban biên tập AnGiangStay",
    viewCount: 1980,
    recommendedHomestays: [
      { id: 1, name: "Núi Sam Heritage Homestay", slug: "nui-sam-heritage-chau-doc", zoneCode: "CHAU_DOC", zoneName: "Châu Đốc — Núi Sam", avgRating: 4.9, reviewCount: 48 },
    ],
  },
  {
    id: 3,
    slug: "san-hoang-hon-ho-ta-pa-va-am-thuc-khmer-tri-ton",
    title: "Săn hoàng hôn Hồ Tà Pạ, cánh đồng thốt nốt và thưởng thức gà đốt Ô Thum Tri Tôn",
    metaDesc: "Lịch trình khám phá Tri Tôn check-in Hồ Tà Pạ xanh ngọc, cây thốt nốt trái tim và nghỉ tại cabin gỗ nhìn ra đồng lúa.",
    content:
      "Tri Tôn mang một vẻ đẹp rất khác giữa lòng miền Tây với những ngọn núi xanh nhấp nhô giữa cánh đồng lúa và hàng thốt nốt thẳng tắp. Buổi chiều tầm 16:30 là khung giờ vàng để ngắm hoàng hôn nhuộm đỏ cánh đồng Tà Pạ.\n\nSau khi chụp ảnh, đừng quên ghé hồ Ô Thum thưởng thức món gà đốt lá chúc trứ danh cùng nước thốt nốt tươi mát lạnh.",
    authorName: "Ban biên tập AnGiangStay",
    viewCount: 1150,
    recommendedHomestays: [
      { id: 10, name: "Tà Pạ Ricefield Retreat", slug: "ta-pa-ricefield-tri-ton", zoneCode: "TRI_TON", zoneName: "Tri Tôn — Hồ Tà Pạ & Thất Sơn", avgRating: 4.92, reviewCount: 54 },
      { id: 11, name: "Sunset Thốt Nốt Cabin", slug: "thot-not-sunset-cabin-tri-ton", zoneCode: "TRI_TON", zoneName: "Tri Tôn — Hồ Tà Pạ & Thất Sơn", avgRating: 4.8, reviewCount: 31 },
    ],
  },
];

export function buildFallbackHomestayDetail(slug: string): HomestayDetail | null {
  const base = FALLBACK_HOMESTAYS.find((h) => h.slug === slug) || FALLBACK_HOMESTAYS[0];
  if (!base) return null;
  const price1 = base.minBasePrice || 550000;
  return {
    id: base.id,
    name: base.name,
    slug: base.slug,
    zoneId: base.zoneId,
    zoneCode: base.zoneCode,
    zoneName: base.zoneName,
    hostId: base.hostId,
    hostName: base.hostName,
    lat: base.lat,
    lng: base.lng,
    approvalStatus: base.approvalStatus,
    avgRating: base.avgRating,
    reviewCount: base.reviewCount,
    roomTypes: [
      {
        id: base.id * 10 + 1,
        homestayId: base.id,
        name: "Bungalow Đôi Hướng Vườn",
        basePrice: price1,
        maxGuests: 2,
        amenities: "Wi-Fi tốc độ cao, Máy lạnh, Phòng tắm riêng, Hiên gỗ uống trà, Xe đạp miễn phí",
        rooms: [
          { id: base.id * 100 + 1, roomTypeId: base.id * 10 + 1, roomTypeName: "Bungalow Đôi Hướng Vườn", roomCode: "P101", isActive: true, available: true },
          { id: base.id * 100 + 2, roomTypeId: base.id * 10 + 1, roomTypeName: "Bungalow Đôi Hướng Vườn", roomCode: "P102", isActive: true, available: true },
        ],
      },
      {
        id: base.id * 10 + 2,
        homestayId: base.id,
        name: "Nhà Gỗ Gia Đình 4 Khách",
        basePrice: Math.round(price1 * 1.5),
        maxGuests: 4,
        amenities: "Wi-Fi, Máy lạnh, 2 giường đôi, Ban công rộng, Tủ lạnh mini, Bãi đỗ ô tô",
        rooms: [
          { id: base.id * 100 + 3, roomTypeId: base.id * 10 + 2, roomTypeName: "Nhà Gỗ Gia Đình 4 Khách", roomCode: "P201", isActive: true, available: true },
        ],
      },
    ],
    nearbyAttractions: FALLBACK_ATTRACTIONS.filter((a) => a.zoneCode === base.zoneCode).map((a, idx) => ({
      ...a,
      distanceKm: Number((1.4 + idx * 1.8).toFixed(1)),
    })),
    nearbyExperiences: FALLBACK_EXPERIENCES.filter((e) => e.zoneCode === base.zoneCode),
  };
}

export const FALLBACK_REVIEWS: Review[] = [
  {
    id: 1,
    bookingId: 101,
    bookingCode: "AGS-20260412-001",
    homestayId: 1,
    homestayName: "Núi Sam Heritage Homestay",
    userId: 10,
    reviewerName: "Lê Minh Khôi",
    rating: 5,
    comment: "Không gian yên bình, chủ nhà hiếu khách và chỉ đường đi Miếu Bà rất tận tình. Phòng sạch sẽ, đúng ảnh, check-in bằng mã QR cực nhanh.",
    createdAt: "2026-06-18T09:15:00",
  },
  {
    id: 2,
    bookingId: 102,
    bookingCode: "AGS-20260502-014",
    homestayId: 1,
    homestayName: "Núi Sam Heritage Homestay",
    userId: 11,
    reviewerName: "Nguyễn Thảo Vy",
    rating: 5,
    comment: "Đặt kèm trải nghiệm bản địa ngay trên web rất tiện, giá hiển thị rõ từng đêm cuối tuần nên không bị bất ngờ chi phí.",
    createdAt: "2026-06-05T14:40:00",
  },
];
