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

export const buildGoogleMapsUrl = (lat: number | string, lng: number | string) =>
  `https://www.google.com/maps/search/?api=1&query=${Number(lat)},${Number(lng)}`;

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
