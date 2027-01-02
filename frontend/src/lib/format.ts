import type { ApprovalStatus, BookingStatus, PayoutStatus, ZoneCode } from "@/types/api";

/** URL công khai của site (không có / cuối); rỗng nếu chưa đặt NEXT_PUBLIC_SITE_URL. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");

/** Chuyển đường dẫn tương đối ("/images/...") sang URL tuyệt đối dựa trên SITE_URL (dùng cho OG/JSON-LD/Canonical). */
export function toAbsoluteUrl(path: string): string {
  if (!path) return SITE_URL || "/";
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return SITE_URL ? `${SITE_URL}${normalized}` : normalized;
}

/** Tính khoảng cách đường chim bay (km) giữa 2 tọa độ GPS bằng công thức Haversine. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Chuỗi JSON-LD an toàn cho <script type="application/ld+json"> (chống đóng thẻ script & line separator). */
export const jsonLd = (data: unknown): string =>
  JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

export function formatVnd(amount: number | null | undefined): string {
  return amount == null || Number.isNaN(Number(amount))
    ? "Liên hệ"
    : `${Math.round(Number(amount)).toLocaleString("vi-VN")} ₫`;
}

export function formatDateVi(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const p = isoDate.slice(0, 10).split("-");
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : isoDate;
}

export function formatDateTimeVi(isoDateTime: string | null | undefined): string {
  if (!isoDateTime) return "—";
  const d = new Date(isoDateTime);
  return Number.isNaN(d.getTime())
    ? isoDateTime
    : d.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

export const toIsoDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

/** Sao chép vào clipboard (Clipboard API → fallback textarea + execCommand). Trả về false nếu cả hai thất bại. */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === "undefined" || !text) return false;
  if (window.isSecureContext && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* thử fallback bên dưới */
    }
  }
  const ta = document.createElement("textarea");
  try {
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:-9999px;left:-9999px;opacity:0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    ta.remove();
  }
}

/** Chuẩn hóa SĐT Việt Nam khớp backend: bỏ khoảng trắng . -, +84/84 → 0. */
export function normalizeVnPhone(raw: string): string {
  const s = raw.replace(/[\s.\-]/g, "");
  return s.startsWith("+84") ? `0${s.slice(3)}` : s.startsWith("84") ? `0${s.slice(2)}` : s;
}

export const isValidVnPhone = (raw: string): boolean =>
  /^(0[35789]\d{8}|02\d{9})$/.test(normalizeVnPhone(raw));

/** Chỉ cho phép đường dẫn nội bộ dạng "/path" (chặn "//host", URL tuyệt đối, ký tự điều khiển). */
export function safeInternalPath(raw: string | null | undefined, fallback = "/"): string {
  return raw && /^\/(?![/\\])/.test(raw) && !/[\u0000-\u001f]/.test(raw) ? raw : fallback;
}

/** Chỉ cho phép liên kết ngoài HTTPS (ví dụ link cổng thanh toán PayOS). */
export function safeHttpsUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const VERIFIED_ATTRACTION_ENTRIES: ReadonlyArray<{
  keywords: readonly string[];
  url: string;
}> = [
  {
    keywords: ["mieu ba", "ba chua xu"],
    url: "https://www.google.com/maps/place/Lady+Temple+at+Sam+Mountain/@10.6823393,105.0802997,17z/data=!4m6!3m5!1s0x310a212738470c33:0xd5bd168bc8d1ddc7!8m2!3d10.6823393!4d105.0802997!16s%2Fg%2F121bq847",
  },
  {
    keywords: ["tay an"],
    url: "https://www.google.com/maps/place/Tay+An+Buddhist+Temple/@10.6812797,105.0810697,17z/data=!4m6!3m5!1s0x310a2120c4e55ad9:0x63b77bc35d1ff56a!8m2!3d10.6812797!4d105.0810697!16s%2Fm%2F043s4bm",
  },
  {
    keywords: ["lang cham", "chau giang"],
    url: "https://www.google.com/maps/place/Th%C3%A1nh+%C4%91%C6%B0%E1%BB%9Dng+H%E1%BB%93i+Gi%C3%A1o+Mubarak/@10.7104094,105.1286151,17z/data=!4m6!3m5!1s0x310a25000b5478ad:0x184e8f5268d31655!8m2!3d10.7104094!4d105.1286151!16s%2Fg%2F11wn7kxv9l",
  },
  {
    keywords: ["rung tram tra su"],
    url: "https://www.google.com/maps/place/Tra+Su+Cajuput+Forest/@10.5850515,105.0579324,15z/data=!4m6!3m5!1s0x310a1fccc2bc43b9:0xf03dafe8c807a960!8m2!3d10.5850515!4d105.0579324!16s%2Fg%2F12b02pq70",
  },
  {
    keywords: ["khu du lich nui cam", "lam vien nui cam"],
    url: "https://www.google.com/maps/place/Khu+du+l%E1%BB%8Bch+L%C3%A2m+Vi%C3%AAn+N%C3%BAi+C%E1%BA%A5m/@10.4953262,105.0252275,16z/data=!4m6!3m5!1s0x310a1d77158d77a1:0xcde7c542221567c9!8m2!3d10.4953262!4d105.0252275!16s%2Fg%2F1td_83l_",
  },
  {
    keywords: ["cho cua khau", "cho tinh bien"],
    url: "https://www.google.com/maps/place/T%E1%BB%8Bnh+Bi%C3%AAn+Market/@10.6059704,104.9446467,17z/data=!4m6!3m5!1s0x3109f4a5e3dbd7e1:0x7a52e153d74a3f63!8m2!3d10.6059704!4d104.9446467!16s%2Fg%2F1yj2mg5y6",
  },
  {
    keywords: ["ho ta pa", "chua ta pa", "doi ta pa"],
    url: "https://www.google.com/maps/place/H%E1%BB%93+%C4%90%C3%A1+%C4%90%E1%BB%93i+T%C3%A0+P%E1%BA%A1,+Tri+T%C3%B4n,+An+Giang/@10.4135479,104.9895143,16z/data=!4m5!3m4!1s0x3109f84c7ff0cca9:0x66de19436e8705f3!8m2!3d10.4135479!4d104.9895143",
  },
  {
    keywords: ["canh dong thot not", "cay thot not"],
    url: "https://www.google.com/maps/place/Khmer+palm+tree+-+heart+shape/@10.4019415,104.9505405,16z/data=!4m6!3m5!1s0x3109f9dbb6a63489:0xa02a54525e689da3!8m2!3d10.4019415!4d104.9505405!16s%2Fg%2F11h0gydx24",
  },
  {
    keywords: ["tuc dup"],
    url: "https://www.google.com/maps/place/Khu+du+l%E1%BB%8Bch+T%E1%BB%A9c+D%E1%BB%A5p,+%C4%90.+15,+Ph%C6%B0%E1%BB%9Bc+Th%E1%BB%8D,+%C3%94+L%C3%A2m,+An+Giang,+Vietnam/@10.3763872,104.9575036,16z/data=!4m6!3m5!1s0x3109f941e7f12c75:0xa5943acd123d1fb8!8m2!3d10.3763872!4d104.9575036!16s%2Fg%2F11cknggqs6",
  },
  {
    keywords: ["cho noi long xuyen"],
    url: "https://www.google.com/maps/place/Long+Xuyen+Floating+Market/@10.3828445,105.4453448,17z/data=!4m6!3m5!1s0x310a7327d4cc1d21:0x3ec5e9a806e6735!8m2!3d10.3828445!4d105.4453448!16s%2Fg%2F11fjz12x6p",
  },
  {
    keywords: ["khu luu niem bac ton", "bac ton", "ton duc thang"],
    url: "https://www.google.com/maps/place/President+Ton+Duc+Thang+Memorial/@10.4060485,105.4460699,17z/data=!4m6!3m5!1s0x310a728f1bf1d4f7:0x333d54ca7f18a907!8m2!3d10.4060485!4d105.4460699!16s%2Fg%2F11_pl2q44",
  },
  {
    keywords: ["bao tang tinh an giang", "bao tang an giang"],
    url: "https://www.google.com/maps/place/An+Giang+Museum/@10.3893646,105.4350504,17z/data=!4m6!3m5!1s0x310a72e8d79bec7b:0xb9b595d7faa24677!8m2!3d10.3893646!4d105.4350504!16s%2Fg%2F11b6dpvh_9",
  },
];

export const VERIFIED_ATTRACTION_MAPS_URLS: Readonly<Record<string, string>> = Object.fromEntries(
  VERIFIED_ATTRACTION_ENTRIES.map((entry) => [entry.keywords[0], entry.url]),
);

function normalizeAttractionLabel(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function findVerifiedAttractionMapsUrl(label: string | null | undefined): string | null {
  if (!label) return null;
  const normalized = normalizeAttractionLabel(label);
  if (!normalized) return null;
  for (const entry of VERIFIED_ATTRACTION_ENTRIES) {
    if (entry.keywords.some((kw) => normalized.includes(kw))) {
      return entry.url;
    }
  }
  return null;
}

export function buildGoogleMapsUrl(
  lat: number | string,
  lng: number | string,
  label?: string,
): string {
  const verified = findVerifiedAttractionMapsUrl(label);
  if (verified) return verified;
  return `https://www.google.com/maps/search/?api=1&query=${Number(lat)},${Number(lng)}`;
}

export const ZONE_META: Record<
  ZoneCode,
  {
    label: string;
    shortName: string;
    tagline: string;
    highlights: string;
    center: [number, number];
  }
> = {
  CHAU_DOC: {
    label: "Châu Đốc — Núi Sam",
    shortName: "Châu Đốc",
    center: [10.701, 105.118],
    tagline: "Tâm linh Miếu Bà, Chùa Tây An & Làng Chăm bên dòng sông Hậu",
    highlights: "Núi Sam • Miếu Bà Chúa Xứ • Làng Chăm",
  },
  TINH_BIEN: {
    label: "Tịnh Biên — Rừng Tràm Trà Sư",
    shortName: "Tịnh Biên",
    center: [10.585, 105.035],
    tagline: "Rừng tràm xanh ngát, săn mây Thiên Cấm Sơn & nông trại xoài",
    highlights: "Trà Sư • Núi Cấm • Farmstay",
  },
  TRI_TON: {
    label: "Tri Tôn — Hồ Tà Pạ & Thất Sơn",
    shortName: "Tri Tôn",
    center: [10.421, 104.996],
    tagline: "Cánh đồng thốt nốt vàng rực, hồ Tà Pạ ngọc bích & văn hóa Khmer",
    highlights: "Hồ Tà Pạ • Cây Thốt Nốt • Phum Sóc",
  },
  LONG_XUYEN: {
    label: "Long Xuyên — Cù Lao Ông Hổ",
    shortName: "Long Xuyên",
    center: [10.386, 105.435],
    tagline: "Chợ nổi bình minh, vườn trái cây cù lao & nhịp sống sông nước",
    highlights: "Cù lao Ông Hổ • Chợ nổi • Vườn trái cây",
  },
};

type BadgeMeta = { label: string; className: string };
export const BOOKING_STATUS_META: Record<BookingStatus, BadgeMeta> = {
  PENDING_HOLD: {
    label: "Đang giữ chỗ",
    className: "bg-amber-100 text-amber-900 border-amber-200",
  },
  CONFIRMED: {
    label: "Đã xác nhận",
    className: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
  COMPLETED: { label: "Hoàn thành", className: "bg-[#1c3d31] text-[#f0d870] border-[#1c3d31]" },
  CANCELLED: { label: "Đã hủy", className: "bg-rose-100 text-rose-800 border-rose-200" },
  EXPIRED: { label: "Hết hạn giữ chỗ", className: "bg-stone-200 text-stone-700 border-stone-300" },
};
export const APPROVAL_STATUS_META: Record<ApprovalStatus, BadgeMeta> = {
  DRAFT: { label: "Bản nháp", className: "bg-stone-100 text-stone-700 border-stone-300" },
  PENDING: { label: "Chờ duyệt", className: "bg-amber-100 text-amber-900 border-amber-200" },
  APPROVED: { label: "Đã duyệt", className: "bg-emerald-100 text-emerald-900 border-emerald-200" },
  REJECTED: { label: "Từ chối", className: "bg-rose-100 text-rose-800 border-rose-200" },
};
export const PAYOUT_STATUS_META: Record<PayoutStatus, BadgeMeta> = {
  PENDING: { label: "Chờ giải ngân", className: "bg-amber-100 text-amber-900 border-amber-200" },
  PAID: {
    label: "Đã giải ngân 85%",
    className: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
};
