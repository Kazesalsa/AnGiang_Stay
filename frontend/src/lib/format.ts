import type {
  ApprovalStatus,
  BookingStatus,
  PayoutStatus,
  ZoneCode,
} from "@/types/api";

export function formatVnd(amount: number | null | undefined): string {
  if (amount == null || Number.isNaN(Number(amount))) return "Liên hệ";
  return `${Math.round(Number(amount)).toLocaleString("vi-VN")} ₫`;
}

export function formatDateVi(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const parts = isoDate.slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTimeVi(isoDateTime: string | null | undefined): string {
  if (!isoDateTime) return "—";
  const d = new Date(isoDateTime);
  if (Number.isNaN(d.getTime())) return isoDateTime;
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function toIsoDate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toIsoDate(dt);
}

/**
 * Sao chép văn bản vào clipboard hoạt động ổn định trên cả HTTPS lẫn HTTP thuần (VD: http://IP_EC2).
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === "undefined" || !text) return false;

  if (window.isSecureContext && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to textarea execCommand fallback
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export function buildGoogleMapsUrl(lat: number | string, lng: number | string): string {
  const cleanLat = Number(lat);
  const cleanLng = Number(lng);
  return `https://www.google.com/maps/search/?api=1&query=${cleanLat},${cleanLng}`;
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
    tagline: "Tâm linh Miếu Bà, Chùa Tây An & Làng Chăm bên dòng sông Hậu",
    highlights: "Núi Sam • Miếu Bà Chúa Xứ • Làng Chăm",
    center: [10.701, 105.118],
  },
  TINH_BIEN: {
    label: "Tịnh Biên — Rừng Tràm Trà Sư",
    shortName: "Tịnh Biên",
    tagline: "Rừng tràm xanh ngát, săn mây Thiên Cấm Sơn & nông trại xoài",
    highlights: "Trà Sư • Núi Cấm • Farmstay",
    center: [10.585, 105.035],
  },
  TRI_TON: {
    label: "Tri Tôn — Hồ Tà Pạ & Thất Sơn",
    shortName: "Tri Tôn",
    tagline: "Cánh đồng thốt nốt vàng rực, hồ Tà Pạ ngọc bích & văn hóa Khmer",
    highlights: "Hồ Tà Pạ • Cây Thốt Nốt • Phum Sóc",
    center: [10.421, 104.996],
  },
  LONG_XUYEN: {
    label: "Long Xuyên — Cù Lao Ông Hổ",
    shortName: "Long Xuyên",
    tagline: "Chợ nổi bình minh, vườn trái cây cù lao & nhịp sống sông nước",
    highlights: "Cù lao Ông Hổ • Chợ nổi • Vườn trái cây",
    center: [10.386, 105.435],
  },
};

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; className: string }
> = {
  PENDING_HOLD: {
    label: "Đang giữ chỗ",
    className: "bg-amber-100 text-amber-900 border-amber-200",
  },
  CONFIRMED: {
    label: "Đã xác nhận",
    className: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
  COMPLETED: {
    label: "Hoàn thành",
    className: "bg-[#1c3d31] text-[#f0d870] border-[#1c3d31]",
  },
  CANCELLED: {
    label: "Đã hủy",
    className: "bg-rose-100 text-rose-800 border-rose-200",
  },
  EXPIRED: {
    label: "Hết hạn giữ chỗ",
    className: "bg-stone-200 text-stone-700 border-stone-300",
  },
};

export const APPROVAL_STATUS_META: Record<
  ApprovalStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Chờ duyệt",
    className: "bg-amber-100 text-amber-900 border-amber-200",
  },
  APPROVED: {
    label: "Đã duyệt",
    className: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
  REJECTED: {
    label: "Từ chối",
    className: "bg-rose-100 text-rose-800 border-rose-200",
  },
};

export const PAYOUT_STATUS_META: Record<
  PayoutStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: "Chờ giải ngân",
    className: "bg-amber-100 text-amber-900 border-amber-200",
  },
  PAID: {
    label: "Đã giải ngân 85%",
    className: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
};
