import type React from "react";
import type { ZoneCode } from "@/types/api";

// Ảnh thực tế An Giang trong public/images/. Homestay mới dùng dữ liệu từ API; bảng cục bộ là dự phòng cho 15 homestay gốc.
export const DEFAULT_FALLBACK_IMAGE = "/images/an-giang/default-fallback.jpg";
export const ALL_AN_GIANG_BANNER = "/images/an-giang/banner-all-an-giang.jpg";

export function handleImageFallback(e: React.SyntheticEvent<HTMLImageElement>): void {
  const img = e.currentTarget;
  if (!img.dataset.fallbackApplied) {
    img.dataset.fallbackApplied = "true";
    img.src = DEFAULT_FALLBACK_IMAGE;
  }
}

/** Chỉ chấp nhận URL nội bộ ("/x"), http: hoặc https:. Chặn javascript:, data:, "//host"... */
export function safeMediaUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const url = raw.trim();
  if (!url || /[\s<>"'\\]/.test(url)) return null;
  if (url.startsWith("/")) return url.startsWith("//") ? null : url;
  try {
    const p = new URL(url).protocol;
    return p === "http:" || p === "https:" ? url : null;
  } catch {
    return null;
  }
}

export const HERO_SLIDES = [
  {
    image: ALL_AN_GIANG_BANNER,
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

const ATT = [
  "/images/an-giang/att-01-mieu-ba-chua-xu.jpg",
  "/images/an-giang/att-02-chua-tay-an.jpg",
  "/images/an-giang/att-03-lang-cham-chau-giang.jpg",
  "/images/an-giang/att-04-rung-tram-tra-su.jpg",
  "/images/an-giang/att-05-nui-cam.jpg",
  "/images/an-giang/att-06-cho-tinh-bien.jpg",
  "/images/an-giang/att-07-ho-ta-pa.jpg",
  "/images/an-giang/att-08-canh-dong-thot-not.jpg",
  "/images/an-giang/att-09-doi-tuc-dup.jpg",
  "/images/an-giang/att-10-cho-noi-long-xuyen.jpg",
  "/images/an-giang/att-11-khu-luu-niem-bac-ton.jpg",
  "/images/an-giang/att-12-bao-tang-an-giang.jpg",
];
const EXP = [
  "/images/an-giang/exp-01-det-tho-cam-cham.jpg",
  "/images/an-giang/exp-02-di-tich-nui-sam.jpg",
  "/images/an-giang/exp-03-thuyen-lang-be-chau-doc.jpg",
  "/images/an-giang/exp-04-bun-ca-chau-doc.jpg",
  "/images/an-giang/exp-05-xuong-tra-su.jpg",
  "/images/an-giang/exp-06-dinh-thien-cam-son.jpg",
  "/images/an-giang/exp-07-duong-thot-not.jpg",
  "/images/an-giang/exp-08-cho-bien-gioi.jpg",
  "/images/an-giang/exp-09-chieu-ta-pa-tri-ton.jpg",
  "/images/an-giang/exp-10-ga-dot-o-thum.jpg",
  "/images/an-giang/exp-11-dap-xe-chua-khmer.jpg",
  "/images/an-giang/exp-12-thuyet-minh-tuc-dup.jpg",
  "/images/an-giang/exp-13-ghe-sang-cho-noi.jpg",
  "/images/an-giang/exp-14-dap-xe-cu-lao-ong-ho.jpg",
  "/images/an-giang/exp-15-am-thuc-toi-long-xuyen.jpg",
];
// [0..14]: ảnh đại diện 15 homestay gốc; [15..29]: ảnh phòng & không gian dùng chung
const PHOTOS = [
  "/images/homestays/hs-01-nui-sam-retreat.jpg",
  "/images/homestays/hs-02-moc-mien-riverside.jpg",
  "/images/homestays/hs-03-chau-giang-riverside.jpg",
  "/images/homestays/hs-04-moc-vien-villa.jpg",
  "/images/homestays/hs-05-sam-son-wooden.jpg",
  "/images/homestays/hs-06-tra-su-green-retreat.jpg",
  "/images/homestays/hs-07-may-ngan-mountain-lodge.jpg",
  "/images/homestays/hs-08-an-hao-farmstay.jpg",
  "/images/homestays/hs-09-that-son-green-haven.jpg",
  "/images/homestays/hs-10-ta-pa-ricefield.jpg",
  "/images/homestays/hs-11-sunset-thot-not-cabin.jpg",
  "/images/homestays/hs-12-phum-soc-heritage.jpg",
  "/images/homestays/hs-13-ong-ho-orchard.jpg",
  "/images/homestays/hs-14-mekong-ferry-house.jpg",
  "/images/homestays/hs-15-mekong-urban-boutique.jpg",
  "/images/homestays/hs-cabin-aframe-tinh-bien.jpg",
  "/images/homestays/hs-campfire-tinh-bien.jpg",
  "/images/homestays/hs-deck-nui-cam-night.jpg",
  "/images/homestays/hs-dining-wood-window.jpg",
  "/images/homestays/hs-facade-chau-doc-town.jpg",
  "/images/homestays/hs-kitchen-la-homestay.jpg",
  "/images/homestays/hs-living-moc-an-giang.jpg",
  "/images/homestays/hs-lounge-chau-doc.jpg",
  "/images/homestays/hs-lounge-marina-long-xuyen.jpg",
  "/images/homestays/hs-room-brick-lua-house.jpg",
  "/images/homestays/hs-room-chau-doc-balcony.jpg",
  "/images/homestays/hs-room-chau-doc-twin.jpg",
  "/images/homestays/hs-room-corner-long-xuyen.jpg",
  "/images/homestays/hs-room-nui-sam-canopy.jpg",
  "/images/homestays/hs-room-wood-tri-ton.jpg",
];

const PHOTO_PRESET_LABELS: readonly string[] = [
  "Núi Sam Retreat — Châu Đốc",
  "Mộc Miên Ven Sông — Châu Đốc",
  "Châu Giang Ven Sông",
  "Biệt Thự Mộc Viên",
  "Nhà Gỗ Sam Sơn — Núi Sam",
  "Rừng Tràm Trà Sư Retreat",
  "Mây Ngàn Lodge — Núi Cấm",
  "An Hảo Farmstay — Tịnh Biên",
  "Thất Sơn Green Haven",
  "Cánh Đồng Lúa Tà Pạ — Tri Tôn",
  "Hoàng Hôn Thốt Nốt — Tri Tôn",
  "Di Sản Phum Sóc — Tri Tôn",
  "Vườn Cây Cù Lao Ông Hổ",
  "Nhà Bến Phà Sông Hậu",
  "Boutique Đô Thị Long Xuyên",
  "Cabin Chữ A — Tịnh Biên",
  "Sân Lửa Trại — Tịnh Biên",
  "Sàn Gỗ Đêm Núi Cấm",
  "Phòng Ăn Cửa Sổ Gỗ",
  "Mặt Tiền Phố Châu Đốc",
  "Bếp Ấm Cúng — Long Xuyên",
  "Phòng Khách Phong Cách Mộc",
  "Không Gian Sinh Hoạt Châu Đốc",
  "Phòng Khách Marina Long Xuyên",
  "Phòng Gạch Mộc — Tri Tôn",
  "Phòng Ban Công Châu Đốc",
  "Phòng Đôi Châu Đốc",
  "Phòng Góc Sáng — Long Xuyên",
  "Phòng Giường Màn Núi Sam",
  "Phòng Gỗ Ấm — Tri Tôn",
];

export interface HomestayPhotoPreset {
  url: string;
  label: string;
}

export const HOMESTAY_PHOTO_PRESETS: readonly HomestayPhotoPreset[] = PHOTOS.map((url, idx) => ({
  url,
  label: PHOTO_PRESET_LABELS[idx] ?? `Ảnh homestay #${idx + 1}`,
}));
const LEGACY_HOMESTAYS: [string, string, number[]][] = [
  ["victoria-nui-sam-lodge-chau-doc", "Vĩnh Đông 1, Phường Núi Sam, TP. Châu Đốc", [28, 9, 4, 22]],
  [
    "fami-nguyen-homestay-chau-doc",
    "Tân Lộ Kiều Lương, Phường Châu Phú B, TP. Châu Đốc",
    [26, 3, 25, 18],
  ],
  [
    "homestay-khoa-chau-doc",
    "116 Nguyễn Văn Thoại, Phường Châu Phú A, TP. Châu Đốc",
    [26, 22, 25, 1],
  ],
  [
    "shelter-homestay-chau-doc",
    "188 Trương Định, Phường Châu Phú B, TP. Châu Đốc",
    [21, 27, 25, 18],
  ],
  [
    "thoai-chau-homestay-nui-sam",
    "470 Hoàng Diệu, Phường Châu Phú B, TP. Châu Đốc",
    [28, 19, 22, 26],
  ],
  ["huong-tram-homestay-tra-su", "Tổ 6, Ấp Mằng Rò, Xã Văn Giáo, TX. Tịnh Biên", [8, 7, 16, 6]],
  [
    "nha-cua-may-homestay-nui-cam",
    "Ấp Thiên Tuế, Xã An Hảo (Núi Cấm), TX. Tịnh Biên",
    [8, 10, 17, 16],
  ],
  [
    "phu-si-homestay-nui-cam",
    "Đường Ba Lưới, Ấp Thiên Tuế, Xã An Hảo, TX. Tịnh Biên",
    [15, 8, 5, 16],
  ],
  [
    "thien-cam-son-camping-homestay",
    "Khu Thiên Tuế, Xã An Hảo (Núi Cấm), TX. Tịnh Biên",
    [6, 15, 17, 5],
  ],
  [
    "tuyet-anh-homestay-tri-ton",
    "86 Nguyễn Thị Minh Khai, Thị trấn Tri Tôn, Huyện Tri Tôn",
    [24, 28, 18, 0],
  ],
  ["windy-hill-homestay-tri-ton", "Ấp Tô Hạ, Xã Núi Tô, Huyện Tri Tôn", [15, 8, 16, 24]],
  ["thnot-homestay-tri-ton", "Ấp Ninh Thuận, Xã An Tức, Huyện Tri Tôn", [29, 1, 26, 18]],
  [
    "tran-trung-nghia-homestay-cu-lao-ong-ho",
    "Tổ 22, Ấp Mỹ An 2, Xã Mỹ Hòa Hưng, TP. Long Xuyên",
    [3, 29, 1, 18],
  ],
  [
    "moc-homestay-marina-long-xuyen",
    "Tòa Marina Plaza, Phường Mỹ Bình, TP. Long Xuyên",
    [23, 27, 20, 21],
  ],
  [
    "la-homestay-long-xuyen",
    "12 Đường số 4, KĐT Tây Sông Hậu, P. Mỹ Phước, TP. Long Xuyên",
    [20, 27, 21, 13],
  ],
];

export interface HomestayMediaLike {
  id?: number | string | null;
  slug?: string | null;
  thumbnailUrl?: string | null;
  galleryUrls?: string[] | string | null;
  address?: string | null;
  description?: string | null;
}
type HomestayRef = HomestayMediaLike | number | string | null | undefined;

function hashSeed(input: number | string): number {
  const str = String(input);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

const toObj = (ref: HomestayRef): HomestayMediaLike =>
  ref != null && typeof ref === "object"
    ? ref
    : { id: ref, slug: typeof ref === "string" ? ref : null };

function legacyIndex(h: HomestayMediaLike): number {
  for (const key of [h.slug, h.id]) {
    if (key == null || key === "") continue;
    const clean = String(key).trim().toLowerCase().replace(/^hs-/, "");
    const bySlug = LEGACY_HOMESTAYS.findIndex(([slug]) => slug === clean);
    if (bySlug >= 0) return bySlug;
    const num = Number(clean);
    if (Number.isInteger(num) && num >= 1 && num <= LEGACY_HOMESTAYS.length) return num - 1;
  }
  return -1;
}

function parseGallery(raw: HomestayMediaLike["galleryUrls"]): string[] {
  let list: unknown = raw;
  if (typeof raw === "string") {
    try {
      list = JSON.parse(raw);
    } catch {
      list = [];
    }
  }
  return Array.isArray(list) ? list.map(safeMediaUrl).filter((u): u is string => !!u) : [];
}

const poolPick = (seed: number | string, offset = 0) =>
  PHOTOS[(hashSeed(String(seed).replace(/^hs-/, "")) + offset) % 15];

export function getHomestayImage(ref: HomestayRef): string {
  const h = toObj(ref);
  const fromApi = safeMediaUrl(h.thumbnailUrl) || parseGallery(h.galleryUrls)[0];
  if (fromApi) return fromApi;
  const idx = legacyIndex(h);
  if (idx >= 0) return PHOTOS[idx];
  const seed = h.slug || h.id;
  return seed == null || seed === "" ? DEFAULT_FALLBACK_IMAGE : poolPick(seed);
}

export function getHomestayGallery(ref: HomestayRef): string[] {
  const h = toObj(ref);
  const gallery = parseGallery(h.galleryUrls);
  const thumb = safeMediaUrl(h.thumbnailUrl);
  if (gallery.length || thumb) return [...new Set([...(thumb ? [thumb] : []), ...gallery])];
  const idx = legacyIndex(h);
  if (idx >= 0) return [PHOTOS[idx], ...LEGACY_HOMESTAYS[idx][2].map((i) => PHOTOS[i])];
  const seed = h.slug || h.id;
  return seed == null || seed === ""
    ? [DEFAULT_FALLBACK_IMAGE]
    : [0, 1, 2, 3, 4].map((o) => poolPick(seed, o));
}

export function getHomestayAddress(ref: HomestayRef, fallbackZoneName?: string): string {
  const h = toObj(ref);
  const idx = legacyIndex(h);
  return (
    h.address?.trim() ||
    (idx >= 0 ? LEGACY_HOMESTAYS[idx][1] : "") ||
    fallbackZoneName ||
    "An Giang"
  );
}

export const getHomestayDescription = (ref: HomestayRef): string =>
  toObj(ref).description?.trim() || "";

function pickByIdOrKeyword(
  list: string[],
  id: number | string | null | undefined,
  text: string,
  rules: [string[], number][],
): string {
  const raw = String(id ?? "").replace(/^at-/, "");
  const num = raw === "" ? NaN : Number(raw);
  if (Number.isInteger(num) && list[num - 1]) return list[num - 1];
  const low = text.toLowerCase();
  const hit = rules.find(([words]) => words.some((w) => low.includes(w)));
  return hit ? list[hit[1]] : DEFAULT_FALLBACK_IMAGE;
}

const ATT_RULES: [string[], number][] = [
  [["miếu bà", "mieu-ba"], 0],
  [["tây an", "tay-an"], 1],
  [["chăm", "chau-giang"], 2],
  [["trà sư", "tra-su"], 3],
  [["núi cấm", "vạn linh"], 4],
  [["chợ tịnh biên"], 5],
  [["tà pạ", "ô thum"], 6],
  [["thốt nốt"], 7],
  [["tức dụp"], 8],
  [["chợ nổi", "ô môi"], 9],
  [["bác tôn", "ông hổ"], 10],
  [["bảo tàng"], 11],
];
const EXP_RULES: [string[], number][] = [
  [["thổ cẩm", "làng chăm"], 0],
  [["bún cá"], 3],
  [["làng bè"], 2],
  [["núi sam", "chợ đêm châu đốc"], 1],
  [["trà sư"], 4],
  [["núi cấm", "thiên cấm sơn"], 5],
  [["đường thốt nốt"], 6],
  [["tịnh biên"], 7],
  [["gà đốt", "ô thum"], 9],
  [["tà pạ"], 8],
  [["chùa khmer"], 10],
  [["tức dụp"], 11],
  [["chợ nổi"], 12],
  [["ông hổ"], 13],
  [["cơm tấm", "bánh bò"], 14],
];
const BLOG_RULES: [string[], string][] = [
  [["tu-tuc"], ATT[8]],
  [["via-ba", "vía bà", "nui-sam", "núi sam"], ATT[0]],
  [["tra-su", "trà sư", "rung-tram"], ATT[3]],
  [["ta-pa", "tà pạ", "thot-not", "thốt nốt", "tri-ton"], ATT[6]],
  [["cho-noi", "chợ nổi", "ong-ho", "long-xuyen"], ATT[9]],
  [["cham", "chăm", "chau-giang"], ATT[2]],
  [["nui-cam", "núi cấm", "bay-nui", "3-ngay"], ATT[4]],
  [["homestay"], PHOTOS[0]],
];

export const getAttractionImage = (id: number | string | null | undefined, titleHint?: string) =>
  pickByIdOrKeyword(ATT, id, `${id ?? ""} ${titleHint ?? ""}`, ATT_RULES);

export const getExperienceImage = (id: number | string | null | undefined, nameHint?: string) =>
  pickByIdOrKeyword(EXP, id, `${nameHint ?? ""} ${id ?? ""}`, EXP_RULES);

export function getBlogImage(slug: string | null | undefined, titleHint?: string): string {
  if (!slug) return DEFAULT_FALLBACK_IMAGE;
  const text = `${slug.trim()} ${titleHint ?? ""}`.toLowerCase();
  return (
    BLOG_RULES.find(([words]) => words.some((w) => text.includes(w)))?.[1] || DEFAULT_FALLBACK_IMAGE
  );
}

export interface FilmstripFrame {
  src: string;
  alt: string;
  location: string;
  zoneLabel: string;
}
export const GALLERY_STRIP_IMAGES: FilmstripFrame[] = (
  [
    [ATT[0], "Miếu Bà Chúa Xứ Núi Sam Châu Đốc", "Miếu Bà Chúa Xứ Núi Sam", "Châu Đốc"],
    [ATT[3], "Rừng tràm Trà Sư Tịnh Biên mùa xanh", "Rừng Tràm Trà Sư", "Tịnh Biên"],
    [ATT[6], "Cánh đồng và triền núi Tà Pạ Tri Tôn", "Cánh Đồng & Đồi Tà Pạ", "Tri Tôn"],
    [ATT[7], "Hàng cây thốt nốt vùng Bảy Núi Tri Tôn", "Cánh Đồng Thốt Nốt", "Tri Tôn"],
    [ATT[1], "Chùa Tây An Cổ Tự dưới chân Núi Sam", "Chùa Tây An Cổ Tự", "Châu Đốc"],
    [ATT[2], "Thánh đường Hồi giáo Làng Chăm Châu Giang", "Làng Chăm Châu Giang", "Châu Đốc"],
    [EXP[2], "Làng bè cá trên ngã ba sông Châu Đốc", "Làng Bè Ngã Ba Sông", "Châu Đốc"],
    [ATT[9], "Ghe xuồng tấp nập tại Chợ nổi Long Xuyên", "Chợ Nổi Long Xuyên", "Long Xuyên"],
  ] as const
).map(([src, alt, location, zoneLabel]) => ({ src, alt, location, zoneLabel }));
