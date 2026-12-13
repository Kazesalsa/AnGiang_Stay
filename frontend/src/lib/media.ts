import type { ZoneCode } from "@/types/api";

// Bộ ảnh du lịch sinh thái / homestay miền Tây chọn lọc (tỷ lệ ổn định, tải nhanh)
// Dùng mapping xác định theo phân khu & id/slug vì backend không lưu cột image_url.

export const HERO_SLIDES = [
  {
    image:
      "https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=1920&q=80",
    eyebrow: "AN GIANG • THẤT SƠN",
    titleTop: "Đặt Phòng Homestay &",
    titleGold: "Trải Nghiệm An Giang",
    subtitle:
      "Từ rừng tràm Trà Sư xanh thẳm đến cánh đồng thốt nốt Tri Tôn — đặt phòng trực tuyến, giữ chỗ minh bạch và khám phá bản địa cùng người dân địa phương.",
  },
  {
    image:
      "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1920&q=80",
    eyebrow: "MÙA NƯỚC NỔI & VÍA BÀ",
    titleTop: "Nghỉ Dưỡng Mộc Mạc",
    titleGold: "Giữa Miền Bảy Núi",
    subtitle:
      "15 Homestay chọn lọc tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên với định giá minh bạch theo mùa và bản đồ điểm tham quan GPS.",
  },
  {
    image:
      "https://images.unsplash.com/photo-1555921015-5532091f6026?auto=format&fit=crop&w=1920&q=80",
    eyebrow: "TRẢI NGHIỆM BẢN ĐỊA",
    titleTop: "Chạm Vào Nhịp Sống",
    titleGold: "Sông Hậu & Phum Sóc",
    subtitle:
      "Chèo xuồng xuyên rừng tràm, thưởng thức ẩm thực Khmer và dạo chợ nổi Long Xuyên lúc bình minh — đặt kèm ngay trong một đơn duy nhất.",
  },
];

export const ZONE_IMAGES: Record<ZoneCode, string> = {
  CHAU_DOC:
    "https://images.unsplash.com/photo-1555921015-5532091f6026?auto=format&fit=crop&w=900&q=80",
  TINH_BIEN:
    "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=900&q=80",
  TRI_TON:
    "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=80",
  LONG_XUYEN:
    "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=900&q=80",
};

const HOMESTAY_GALLERY_POOL = [
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1587061949409-02df41d5e562?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80",
];

const EXPERIENCE_POOL = [
  "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=80",
  "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1000&q=80",
  "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1000&q=80",
  "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1000&q=80",
  "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1000&q=80",
  "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1000&q=80",
];

const BLOG_POOL = [
  "https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=1100&q=80",
  "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1100&q=80",
  "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1100&q=80",
  "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1100&q=80",
  "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1100&q=80",
  "https://images.unsplash.com/photo-1555921015-5532091f6026?auto=format&fit=crop&w=1100&q=80",
];

export const GALLERY_STRIP_IMAGES = [
  { src: ZONE_IMAGES.TINH_BIEN, alt: "Rừng tràm Trà Sư An Giang" },
  { src: ZONE_IMAGES.TRI_TON, alt: "Cánh đồng thốt nốt Tri Tôn" },
  { src: HOMESTAY_GALLERY_POOL[0], alt: "Không gian nghỉ dưỡng sinh thái" },
  { src: ZONE_IMAGES.CHAU_DOC, alt: "Hoàng hôn vùng Bảy Núi Châu Đốc" },
  { src: HOMESTAY_GALLERY_POOL[3], alt: "Bungalow gỗ giữa vườn cây trái" },
  { src: ZONE_IMAGES.LONG_XUYEN, alt: "Sông nước Cù Lao Ông Hổ" },
];

export function getHomestayImage(idOrSeed: number | string): string {
  const idx = hashSeed(idOrSeed) % HOMESTAY_GALLERY_POOL.length;
  return HOMESTAY_GALLERY_POOL[idx];
}

export function getHomestayGallery(idOrSeed: number | string): string[] {
  const start = hashSeed(idOrSeed) % HOMESTAY_GALLERY_POOL.length;
  return [0, 1, 2, 3, 4, 5].map(
    (offset) => HOMESTAY_GALLERY_POOL[(start + offset) % HOMESTAY_GALLERY_POOL.length]
  );
}

export function getExperienceImage(idOrSeed: number | string): string {
  return EXPERIENCE_POOL[hashSeed(idOrSeed) % EXPERIENCE_POOL.length];
}

export function getBlogImage(idOrSeed: number | string): string {
  return BLOG_POOL[hashSeed(idOrSeed) % BLOG_POOL.length];
}

function hashSeed(input: number | string): number {
  const str = String(input);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
