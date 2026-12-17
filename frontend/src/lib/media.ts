import type React from "react";
import type { ZoneCode } from "@/types/api";

// Toàn bộ ảnh danh thắng, trải nghiệm bản địa và 15 Homestay đều là ảnh chụp thực tế
// tại An Giang & miền Tây Nam Bộ, đã chuẩn hóa cục bộ trong public/images/.

export const DEFAULT_FALLBACK_IMAGE = "/images/an-giang/default-fallback.jpg";
export const ALL_AN_GIANG_BANNER = "/images/an-giang/banner-all-an-giang.jpg";

export function handleImageFallback(e: React.SyntheticEvent<HTMLImageElement>): void {
  const img = e.currentTarget;
  if (!img.dataset.fallbackApplied) {
    img.dataset.fallbackApplied = "true";
    img.src = DEFAULT_FALLBACK_IMAGE;
  }
}

export const HERO_SLIDES = [
  {
    image: "/images/an-giang/banner-all-an-giang.jpg",
    eyebrow: "THATSON TRAILS • AN GIANG",
    titleTop: "Đặt Phòng Homestay &",
    titleGold: "Trải Nghiệm Miền Bảy Núi",
    subtitle:
      "Từ rừng tràm Trà Sư xanh thẳm đến cánh đồng thốt nốt Tri Tôn — đặt phòng trực tuyến, giữ chỗ minh bạch và khám phá bản địa cùng người dân địa phương.",
  },
  {
    image: "/images/an-giang/att-07-ho-ta-pa.jpg",
    eyebrow: "THẤT SƠN & ĐỒNG THỐT NỐT",
    titleTop: "Nghỉ Dưỡng Mộc Mạc",
    titleGold: "Giữa Lòng An Giang",
    subtitle:
      "15 Homestay chọn lọc tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên với định giá minh bạch theo mùa và bản đồ điểm tham quan GPS.",
  },
  {
    image: "/images/an-giang/exp-03-thuyen-lang-be-chau-doc.jpg",
    eyebrow: "TRẢI NGHIỆM BẢN ĐỊA",
    titleTop: "Chạm Vào Nhịp Sống",
    titleGold: "Sông Hậu & Phum Sóc",
    subtitle:
      "Chèo xuồng xuyên rừng tràm, thưởng thức ẩm thực Khmer và dạo chợ nổi Long Xuyên lúc bình minh — đặt kèm ngay trong một đơn duy nhất.",
  },
];

export const ZONE_IMAGES: Record<ZoneCode, string> = {
  CHAU_DOC: "/images/an-giang/zone-chau-doc.jpg",
  TINH_BIEN: "/images/an-giang/zone-tinh-bien.jpg",
  TRI_TON: "/images/an-giang/att-07-ho-ta-pa.jpg",
  LONG_XUYEN: "/images/an-giang/zone-long-xuyen.jpg",
};

// 15 ảnh đại diện thực tế riêng biệt cho 15 Homestay tại 4 phân khu An Giang
const HOMESTAY_IMAGE_BY_ID: Record<number, string> = {
  1: "/images/homestays/hs-01-nui-sam-retreat.jpg",
  2: "/images/homestays/hs-02-moc-mien-riverside.jpg",
  3: "/images/homestays/hs-03-chau-giang-riverside.jpg",
  4: "/images/homestays/hs-04-moc-vien-villa.jpg",
  5: "/images/homestays/hs-05-sam-son-wooden.jpg",
  6: "/images/homestays/hs-06-tra-su-green-retreat.jpg",
  7: "/images/homestays/hs-07-may-ngan-mountain-lodge.jpg",
  8: "/images/homestays/hs-08-an-hao-farmstay.jpg",
  9: "/images/homestays/hs-09-that-son-green-haven.jpg",
  10: "/images/homestays/hs-10-ta-pa-ricefield.jpg",
  11: "/images/homestays/hs-11-sunset-thot-not-cabin.jpg",
  12: "/images/homestays/hs-12-phum-soc-heritage.jpg",
  13: "/images/homestays/hs-13-ong-ho-orchard.jpg",
  14: "/images/homestays/hs-14-mekong-ferry-house.jpg",
  15: "/images/homestays/hs-15-mekong-urban-boutique.jpg",
};

const HOMESTAY_ID_BY_SLUG: Record<string, number> = {
  "victoria-nui-sam-lodge-chau-doc": 1,
  "fami-nguyen-homestay-chau-doc": 2,
  "homestay-khoa-chau-doc": 3,
  "shelter-homestay-chau-doc": 4,
  "thoai-chau-homestay-nui-sam": 5,
  "huong-tram-homestay-tra-su": 6,
  "nha-cua-may-homestay-nui-cam": 7,
  "phu-si-homestay-nui-cam": 8,
  "thien-cam-son-camping-homestay": 9,
  "tuyet-anh-homestay-tri-ton": 10,
  "windy-hill-homestay-tri-ton": 11,
  "thnot-homestay-tri-ton": 12,
  "tran-trung-nghia-homestay-cu-lao-ong-ho": 13,
  "moc-homestay-marina-long-xuyen": 14,
  "la-homestay-long-xuyen": 15,
};

// Địa chỉ thực tế tại An Giang của 15 cơ sở lưu trú trong danh mục nền tảng
const HOMESTAY_ADDRESS_BY_ID: Record<number, string> = {
  1: "Vĩnh Đông 1, Phường Núi Sam, TP. Châu Đốc",
  2: "Tân Lộ Kiều Lương, Phường Châu Phú B, TP. Châu Đốc",
  3: "116 Nguyễn Văn Thoại, Phường Châu Phú A, TP. Châu Đốc",
  4: "188 Trương Định, Phường Châu Phú B, TP. Châu Đốc",
  5: "470 Hoàng Diệu, Phường Châu Phú B, TP. Châu Đốc",
  6: "Tổ 6, Ấp Mằng Rò, Xã Văn Giáo, TX. Tịnh Biên",
  7: "Ấp Thiên Tuế, Xã An Hảo (Núi Cấm), TX. Tịnh Biên",
  8: "Đường Ba Lưới, Ấp Thiên Tuế, Xã An Hảo, TX. Tịnh Biên",
  9: "Khu Thiên Tuế, Xã An Hảo (Núi Cấm), TX. Tịnh Biên",
  10: "86 Nguyễn Thị Minh Khai, Thị trấn Tri Tôn, Huyện Tri Tôn",
  11: "Ấp Tô Hạ, Xã Núi Tô, Huyện Tri Tôn",
  12: "Ấp Ninh Thuận, Xã An Tức, Huyện Tri Tôn",
  13: "Tổ 22, Ấp Mỹ An 2, Xã Mỹ Hòa Hưng, TP. Long Xuyên",
  14: "Tòa Marina Plaza, Phường Mỹ Bình, TP. Long Xuyên",
  15: "12 Đường số 4, KĐT Tây Sông Hậu, P. Mỹ Phước, TP. Long Xuyên",
};

// Bộ 5 ảnh thực tế (ngoại cảnh + phòng ngủ + không gian sinh hoạt) cho từng Homestay
const HOMESTAY_GALLERY_BY_ID: Record<number, string[]> = {
  1: [
    "/images/homestays/hs-01-nui-sam-retreat.jpg",
    "/images/homestays/hs-room-nui-sam-canopy.jpg",
    "/images/homestays/hs-10-ta-pa-ricefield.jpg",
    "/images/homestays/hs-05-sam-son-wooden.jpg",
    "/images/homestays/hs-lounge-chau-doc.jpg",
  ],
  2: [
    "/images/homestays/hs-02-moc-mien-riverside.jpg",
    "/images/homestays/hs-room-chau-doc-twin.jpg",
    "/images/homestays/hs-04-moc-vien-villa.jpg",
    "/images/homestays/hs-room-chau-doc-balcony.jpg",
    "/images/homestays/hs-dining-wood-window.jpg",
  ],
  3: [
    "/images/homestays/hs-03-chau-giang-riverside.jpg",
    "/images/homestays/hs-room-chau-doc-twin.jpg",
    "/images/homestays/hs-lounge-chau-doc.jpg",
    "/images/homestays/hs-room-chau-doc-balcony.jpg",
    "/images/homestays/hs-02-moc-mien-riverside.jpg",
  ],
  4: [
    "/images/homestays/hs-04-moc-vien-villa.jpg",
    "/images/homestays/hs-living-moc-an-giang.jpg",
    "/images/homestays/hs-room-corner-long-xuyen.jpg",
    "/images/homestays/hs-room-chau-doc-balcony.jpg",
    "/images/homestays/hs-dining-wood-window.jpg",
  ],
  5: [
    "/images/homestays/hs-05-sam-son-wooden.jpg",
    "/images/homestays/hs-room-nui-sam-canopy.jpg",
    "/images/homestays/hs-facade-chau-doc-town.jpg",
    "/images/homestays/hs-lounge-chau-doc.jpg",
    "/images/homestays/hs-room-chau-doc-twin.jpg",
  ],
  6: [
    "/images/homestays/hs-06-tra-su-green-retreat.jpg",
    "/images/homestays/hs-09-that-son-green-haven.jpg",
    "/images/homestays/hs-08-an-hao-farmstay.jpg",
    "/images/homestays/hs-campfire-tinh-bien.jpg",
    "/images/homestays/hs-07-may-ngan-mountain-lodge.jpg",
  ],
  7: [
    "/images/homestays/hs-07-may-ngan-mountain-lodge.jpg",
    "/images/homestays/hs-09-that-son-green-haven.jpg",
    "/images/homestays/hs-11-sunset-thot-not-cabin.jpg",
    "/images/homestays/hs-deck-nui-cam-night.jpg",
    "/images/homestays/hs-campfire-tinh-bien.jpg",
  ],
  8: [
    "/images/homestays/hs-08-an-hao-farmstay.jpg",
    "/images/homestays/hs-cabin-aframe-tinh-bien.jpg",
    "/images/homestays/hs-09-that-son-green-haven.jpg",
    "/images/homestays/hs-06-tra-su-green-retreat.jpg",
    "/images/homestays/hs-campfire-tinh-bien.jpg",
  ],
  9: [
    "/images/homestays/hs-09-that-son-green-haven.jpg",
    "/images/homestays/hs-07-may-ngan-mountain-lodge.jpg",
    "/images/homestays/hs-cabin-aframe-tinh-bien.jpg",
    "/images/homestays/hs-deck-nui-cam-night.jpg",
    "/images/homestays/hs-06-tra-su-green-retreat.jpg",
  ],
  10: [
    "/images/homestays/hs-10-ta-pa-ricefield.jpg",
    "/images/homestays/hs-room-brick-lua-house.jpg",
    "/images/homestays/hs-room-nui-sam-canopy.jpg",
    "/images/homestays/hs-dining-wood-window.jpg",
    "/images/homestays/hs-01-nui-sam-retreat.jpg",
  ],
  11: [
    "/images/homestays/hs-11-sunset-thot-not-cabin.jpg",
    "/images/homestays/hs-cabin-aframe-tinh-bien.jpg",
    "/images/homestays/hs-09-that-son-green-haven.jpg",
    "/images/homestays/hs-campfire-tinh-bien.jpg",
    "/images/homestays/hs-room-brick-lua-house.jpg",
  ],
  12: [
    "/images/homestays/hs-12-phum-soc-heritage.jpg",
    "/images/homestays/hs-room-wood-tri-ton.jpg",
    "/images/homestays/hs-02-moc-mien-riverside.jpg",
    "/images/homestays/hs-room-chau-doc-twin.jpg",
    "/images/homestays/hs-dining-wood-window.jpg",
  ],
  13: [
    "/images/homestays/hs-13-ong-ho-orchard.jpg",
    "/images/homestays/hs-04-moc-vien-villa.jpg",
    "/images/homestays/hs-room-wood-tri-ton.jpg",
    "/images/homestays/hs-02-moc-mien-riverside.jpg",
    "/images/homestays/hs-dining-wood-window.jpg",
  ],
  14: [
    "/images/homestays/hs-14-mekong-ferry-house.jpg",
    "/images/homestays/hs-lounge-marina-long-xuyen.jpg",
    "/images/homestays/hs-room-corner-long-xuyen.jpg",
    "/images/homestays/hs-kitchen-la-homestay.jpg",
    "/images/homestays/hs-living-moc-an-giang.jpg",
  ],
  15: [
    "/images/homestays/hs-15-mekong-urban-boutique.jpg",
    "/images/homestays/hs-kitchen-la-homestay.jpg",
    "/images/homestays/hs-room-corner-long-xuyen.jpg",
    "/images/homestays/hs-living-moc-an-giang.jpg",
    "/images/homestays/hs-14-mekong-ferry-house.jpg",
  ],
};

// Kho ảnh thực tế dự phòng cho Homestay mới do Chủ nhà tự đăng thêm trên hệ thống
const HOMESTAY_REAL_POOL = Object.values(HOMESTAY_IMAGE_BY_ID);

// 12 Điểm tham quan An Giang (khớp 1:1 ID 1..12 trong seed_data.py)
const ATTRACTION_IMAGE_BY_ID: Record<number, string> = {
  1: "/images/an-giang/att-01-mieu-ba-chua-xu.jpg",
  2: "/images/an-giang/att-02-chua-tay-an.jpg",
  3: "/images/an-giang/att-03-lang-cham-chau-giang.jpg",
  4: "/images/an-giang/att-04-rung-tram-tra-su.jpg",
  5: "/images/an-giang/att-05-nui-cam.jpg",
  6: "/images/an-giang/att-06-cho-tinh-bien.jpg",
  7: "/images/an-giang/att-07-ho-ta-pa.jpg",
  8: "/images/an-giang/att-08-canh-dong-thot-not.jpg",
  9: "/images/an-giang/att-09-doi-tuc-dup.jpg",
  10: "/images/an-giang/att-10-cho-noi-long-xuyen.jpg",
  11: "/images/an-giang/att-11-khu-luu-niem-bac-ton.jpg",
  12: "/images/an-giang/att-12-bao-tang-an-giang.jpg",
};

// 15 Trải nghiệm bản địa An Giang — 15 ảnh riêng biệt hoàn toàn, KHÔNG trùng nhau
const EXPERIENCE_IMAGE_BY_ID: Record<number, string> = {
  1: "/images/an-giang/exp-01-det-tho-cam-cham.jpg",
  2: "/images/an-giang/exp-02-di-tich-nui-sam.jpg",
  3: "/images/an-giang/exp-03-thuyen-lang-be-chau-doc.jpg",
  4: "/images/an-giang/exp-04-bun-ca-chau-doc.jpg",
  5: "/images/an-giang/exp-05-xuong-tra-su.jpg",
  6: "/images/an-giang/exp-06-dinh-thien-cam-son.jpg",
  7: "/images/an-giang/exp-07-duong-thot-not.jpg",
  8: "/images/an-giang/exp-08-cho-bien-gioi.jpg",
  9: "/images/an-giang/exp-09-chieu-ta-pa-tri-ton.jpg",
  10: "/images/an-giang/exp-10-ga-dot-o-thum.jpg",
  11: "/images/an-giang/exp-11-dap-xe-chua-khmer.jpg",
  12: "/images/an-giang/exp-12-thuyet-minh-tuc-dup.jpg",
  13: "/images/an-giang/exp-13-ghe-sang-cho-noi.jpg",
  14: "/images/an-giang/exp-14-dap-xe-cu-lao-ong-ho.jpg",
  15: "/images/an-giang/exp-15-am-thuc-toi-long-xuyen.jpg",
};

// 06 Bài viết Cẩm nang du lịch An Giang (khớp slug trong seed_data.py)
const BLOG_IMAGE_BY_SLUG: Record<string, string> = {
  "cam-nang-le-hoi-via-ba-chua-xu-nui-sam-chau-doc-2026":
    "/images/an-giang/att-01-mieu-ba-chua-xu.jpg",
  "cam-nang-hanh-huong-via-ba-chua-xu-nui-sam":
    "/images/an-giang/att-01-mieu-ba-chua-xu.jpg",
  "kinh-nghiem-di-rung-tram-tra-su-tinh-bien-tu-a-den-z":
    "/images/an-giang/att-04-rung-tram-tra-su.jpg",
  "kinh-nghiem-du-lich-rung-tram-tra-su-mua-nuoc-noi":
    "/images/an-giang/att-04-rung-tram-tra-su.jpg",
  "check-in-ho-ta-pa-canh-dong-thot-not-tri-ton-an-giang":
    "/images/an-giang/att-07-ho-ta-pa.jpg",
  "san-hoang-hon-ho-ta-pa-va-am-thuc-khmer-tri-ton":
    "/images/an-giang/att-07-ho-ta-pa.jpg",
  "cho-noi-long-xuyen-va-cu-lao-ong-ho-net-dep-song-nuoc":
    "/images/an-giang/att-10-cho-noi-long-xuyen.jpg",
  "lich-trinh-du-lich-an-giang-3-ngay-2-dem-tu-tuc":
    "/images/an-giang/att-09-doi-tuc-dup.jpg",
  "top-homestay-an-giang-view-dep-cho-gia-dinh-va-nhom-ban":
    "/images/homestays/hs-01-nui-sam-retreat.jpg",
};

// Dải cuộn phim 35mm "An Giang Qua Ống Kính" — 100% ảnh thật An Giang kèm tên địa danh
export interface FilmstripFrame {
  src: string;
  alt: string;
  location: string;
  zoneLabel: string;
}

export const GALLERY_STRIP_IMAGES: FilmstripFrame[] = [
  {
    src: "/images/an-giang/att-01-mieu-ba-chua-xu.jpg",
    alt: "Miếu Bà Chúa Xứ Núi Sam Châu Đốc",
    location: "Miếu Bà Chúa Xứ Núi Sam",
    zoneLabel: "Châu Đốc",
  },
  {
    src: "/images/an-giang/att-04-rung-tram-tra-su.jpg",
    alt: "Rừng tràm Trà Sư Tịnh Biên mùa xanh",
    location: "Rừng Tràm Trà Sư",
    zoneLabel: "Tịnh Biên",
  },
  {
    src: "/images/an-giang/att-07-ho-ta-pa.jpg",
    alt: "Cánh đồng và triền núi Tà Pạ Tri Tôn",
    location: "Cánh Đồng & Đồi Tà Pạ",
    zoneLabel: "Tri Tôn",
  },
  {
    src: "/images/an-giang/att-08-canh-dong-thot-not.jpg",
    alt: "Hàng cây thốt nốt vùng Bảy Núi Tri Tôn",
    location: "Cánh Đồng Thốt Nốt",
    zoneLabel: "Tri Tôn",
  },
  {
    src: "/images/an-giang/att-02-chua-tay-an.jpg",
    alt: "Chùa Tây An Cổ Tự dưới chân Núi Sam",
    location: "Chùa Tây An Cổ Tự",
    zoneLabel: "Châu Đốc",
  },
  {
    src: "/images/an-giang/att-03-lang-cham-chau-giang.jpg",
    alt: "Thánh đường Hồi giáo Làng Chăm Châu Giang",
    location: "Làng Chăm Châu Giang",
    zoneLabel: "Châu Đốc",
  },
  {
    src: "/images/an-giang/exp-03-thuyen-lang-be-chau-doc.jpg",
    alt: "Làng bè cá trên ngã ba sông Châu Đốc",
    location: "Làng Bè Ngã Ba Sông",
    zoneLabel: "Châu Đốc",
  },
  {
    src: "/images/an-giang/att-10-cho-noi-long-xuyen.jpg",
    alt: "Ghe xuồng tấp nập tại Chợ nổi Long Xuyên",
    location: "Chợ Nổi Long Xuyên",
    zoneLabel: "Long Xuyên",
  },
];

function resolveHomestayId(idOrSeed: number | string | null | undefined): number | null {
  if (idOrSeed == null || idOrSeed === "") return null;
  if (typeof idOrSeed === "number" && HOMESTAY_IMAGE_BY_ID[idOrSeed]) {
    return idOrSeed;
  }
  const clean = String(idOrSeed).trim().toLowerCase().replace(/^hs-/, "");
  if (HOMESTAY_ID_BY_SLUG[clean]) {
    return HOMESTAY_ID_BY_SLUG[clean];
  }
  const num = Number(clean);
  if (Number.isInteger(num) && HOMESTAY_IMAGE_BY_ID[num]) {
    return num;
  }
  return null;
}

export function getHomestayImage(idOrSeed: number | string | null | undefined): string {
  if (idOrSeed == null || idOrSeed === "") return DEFAULT_FALLBACK_IMAGE;
  const resolvedId = resolveHomestayId(idOrSeed);
  if (resolvedId && HOMESTAY_IMAGE_BY_ID[resolvedId]) {
    return HOMESTAY_IMAGE_BY_ID[resolvedId];
  }
  const cleanSeed = String(idOrSeed).replace(/^hs-/, "");
  const idx = hashSeed(cleanSeed) % HOMESTAY_REAL_POOL.length;
  return HOMESTAY_REAL_POOL[idx] || DEFAULT_FALLBACK_IMAGE;
}

export function getHomestayAddress(
  idOrSeed: number | string | null | undefined,
  fallbackZoneName?: string
): string {
  const resolvedId = resolveHomestayId(idOrSeed);
  if (resolvedId && HOMESTAY_ADDRESS_BY_ID[resolvedId]) {
    return HOMESTAY_ADDRESS_BY_ID[resolvedId];
  }
  return fallbackZoneName || "An Giang";
}

export function getHomestayGallery(idOrSeed: number | string | null | undefined): string[] {
  if (idOrSeed == null || idOrSeed === "") return [DEFAULT_FALLBACK_IMAGE];
  const resolvedId = resolveHomestayId(idOrSeed);
  if (resolvedId && HOMESTAY_GALLERY_BY_ID[resolvedId]) {
    return HOMESTAY_GALLERY_BY_ID[resolvedId];
  }
  const start = hashSeed(idOrSeed) % HOMESTAY_REAL_POOL.length;
  return [0, 1, 2, 3, 4].map(
    (offset) => HOMESTAY_REAL_POOL[(start + offset) % HOMESTAY_REAL_POOL.length]
  );
}

export function getAttractionImage(
  idOrSeed: number | string | null | undefined,
  titleHint?: string
): string {
  if (idOrSeed != null && idOrSeed !== "") {
    const raw = String(idOrSeed).replace(/^at-/, "");
    const num = Number(raw);
    if (Number.isInteger(num) && ATTRACTION_IMAGE_BY_ID[num]) {
      return ATTRACTION_IMAGE_BY_ID[num];
    }
  }
  const text = `${idOrSeed ?? ""} ${titleHint ?? ""}`.toLowerCase();
  if (text.includes("miếu bà") || text.includes("mieu-ba")) return ATTRACTION_IMAGE_BY_ID[1];
  if (text.includes("tây an") || text.includes("tay-an")) return ATTRACTION_IMAGE_BY_ID[2];
  if (text.includes("chăm") || text.includes("chau-giang")) return ATTRACTION_IMAGE_BY_ID[3];
  if (text.includes("trà sư") || text.includes("tra-su")) return ATTRACTION_IMAGE_BY_ID[4];
  if (text.includes("núi cấm") || text.includes("vạn linh")) return ATTRACTION_IMAGE_BY_ID[5];
  if (text.includes("chợ") && text.includes("tịnh biên")) return ATTRACTION_IMAGE_BY_ID[6];
  if (text.includes("tà pạ") || text.includes("ô thum")) return ATTRACTION_IMAGE_BY_ID[7];
  if (text.includes("thốt nốt")) return ATTRACTION_IMAGE_BY_ID[8];
  if (text.includes("tức dụp")) return ATTRACTION_IMAGE_BY_ID[9];
  if (text.includes("chợ nổi") || text.includes("ô môi")) return ATTRACTION_IMAGE_BY_ID[10];
  if (text.includes("bác tôn") || text.includes("ông hổ")) return ATTRACTION_IMAGE_BY_ID[11];
  if (text.includes("bảo tàng")) return ATTRACTION_IMAGE_BY_ID[12];
  return DEFAULT_FALLBACK_IMAGE;
}

export function getExperienceImage(
  idOrSeed: number | string | null | undefined,
  nameHint?: string
): string {
  if (typeof idOrSeed === "number" && EXPERIENCE_IMAGE_BY_ID[idOrSeed]) {
    return EXPERIENCE_IMAGE_BY_ID[idOrSeed];
  }
  if (typeof idOrSeed === "string") {
    const num = Number(idOrSeed);
    if (Number.isInteger(num) && EXPERIENCE_IMAGE_BY_ID[num]) {
      return EXPERIENCE_IMAGE_BY_ID[num];
    }
  }
  const text = `${nameHint ?? ""} ${idOrSeed ?? ""}`.toLowerCase();
  if (text.includes("thổ cẩm") || text.includes("làng chăm")) return EXPERIENCE_IMAGE_BY_ID[1];
  if (text.includes("bún cá")) return EXPERIENCE_IMAGE_BY_ID[4];
  if (text.includes("làng bè")) return EXPERIENCE_IMAGE_BY_ID[3];
  if (text.includes("núi sam") || text.includes("chợ đêm châu đốc")) return EXPERIENCE_IMAGE_BY_ID[2];
  if (text.includes("trà sư")) return EXPERIENCE_IMAGE_BY_ID[5];
  if (text.includes("núi cấm") || text.includes("thiên cấm sơn")) return EXPERIENCE_IMAGE_BY_ID[6];
  if (text.includes("đường thốt nốt")) return EXPERIENCE_IMAGE_BY_ID[7];
  if (text.includes("tịnh biên")) return EXPERIENCE_IMAGE_BY_ID[8];
  if (text.includes("gà đốt") || text.includes("ô thum")) return EXPERIENCE_IMAGE_BY_ID[10];
  if (text.includes("tà pạ")) return EXPERIENCE_IMAGE_BY_ID[9];
  if (text.includes("chùa khmer")) return EXPERIENCE_IMAGE_BY_ID[11];
  if (text.includes("tức dụp")) return EXPERIENCE_IMAGE_BY_ID[12];
  if (text.includes("chợ nổi")) return EXPERIENCE_IMAGE_BY_ID[13];
  if (text.includes("ông hổ")) return EXPERIENCE_IMAGE_BY_ID[14];
  if (text.includes("cơm tấm") || text.includes("bánh bò")) return EXPERIENCE_IMAGE_BY_ID[15];
  return DEFAULT_FALLBACK_IMAGE;
}

export function getBlogImage(
  slugOrSeed: number | string | null | undefined,
  titleHint?: string
): string {
  if (slugOrSeed == null || slugOrSeed === "") return DEFAULT_FALLBACK_IMAGE;
  const key = String(slugOrSeed).trim().toLowerCase();
  if (BLOG_IMAGE_BY_SLUG[key]) {
    return BLOG_IMAGE_BY_SLUG[key];
  }
  const text = `${key} ${(titleHint ?? "").toLowerCase()}`;
  if (text.includes("via-ba") || text.includes("vía bà") || text.includes("nui-sam") || text.includes("núi sam")) {
    return "/images/an-giang/att-01-mieu-ba-chua-xu.jpg";
  }
  if (text.includes("tra-su") || text.includes("trà sư") || text.includes("rung-tram")) {
    return "/images/an-giang/att-04-rung-tram-tra-su.jpg";
  }
  if (text.includes("ta-pa") || text.includes("tà pạ") || text.includes("thot-not") || text.includes("thốt nốt") || text.includes("tri-ton")) {
    return "/images/an-giang/att-07-ho-ta-pa.jpg";
  }
  if (text.includes("cho-noi") || text.includes("chợ nổi") || text.includes("ong-ho") || text.includes("long-xuyen")) {
    return "/images/an-giang/att-10-cho-noi-long-xuyen.jpg";
  }
  if (text.includes("cham") || text.includes("chăm") || text.includes("chau-giang")) {
    return "/images/an-giang/att-03-lang-cham-chau-giang.jpg";
  }
  if (text.includes("nui-cam") || text.includes("núi cấm") || text.includes("bay-nui") || text.includes("3-ngay")) {
    return "/images/an-giang/att-05-nui-cam.jpg";
  }
  if (text.includes("homestay")) {
    return "/images/homestays/hs-01-nui-sam-retreat.jpg";
  }
  return DEFAULT_FALLBACK_IMAGE;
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
