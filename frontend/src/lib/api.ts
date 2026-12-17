import type {
  ApiResponse,
  ApprovalStatus,
  Attraction,
  AuthResponse,
  BlogPost,
  Booking,
  DiscountType,
  Experience,
  HomestayDetail,
  HomestaySummary,
  PageResponse,
  PaymentLink,
  Payout,
  PayoutStatus,
  PricePreviewResponse,
  PricingRule,
  Review,
  Role,
  RoomCalendarDay,
  RoomItem,
  RoomLock,
  RoomTypeItem,
  UserProfile,
  Voucher,
  Zone,
  ZoneCode,
} from "@/types/api";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL !== undefined
    ? process.env.NEXT_PUBLIC_API_URL
    : "http://localhost:8081";

export const SERVER_API_BASE_URL = (
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8081"
).replace("://localhost", "://127.0.0.1");

const TOKEN_STORAGE_KEY = "ag_access_token";

export class ApiError extends Error {
  status: number;
  errorCode?: string | null;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    errorCode?: string | null,
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errorCode = errorCode;
    this.fieldErrors = fieldErrors;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

function buildQuery(params: Record<string, unknown>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      qs.set(key, String(value));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : "";
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  const token = getStoredToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      "Không thể kết nối máy chủ Backend. Hãy kiểm tra Spring Boot đang chạy tại " +
        API_BASE_URL,
      0,
      "NETWORK_ERROR"
    );
  }

  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await res.json()) as ApiResponse<T>;
  } catch {
    payload = null;
  }

  if (!res.ok || (payload && !payload.success)) {
    let fieldErrors: Record<string, string> | undefined;
    const rawData = payload?.data as unknown;
    if (rawData && typeof rawData === "object" && !Array.isArray(rawData)) {
      const entries = Object.entries(rawData as Record<string, unknown>).filter(
        ([, val]) => typeof val === "string" && val.trim().length > 0
      ) as [string, string][];
      if (entries.length > 0) {
        fieldErrors = Object.fromEntries(entries);
      }
    }

    const fieldSummary = fieldErrors ? Object.values(fieldErrors).join(" • ") : "";
    const rawMsg = payload?.message?.trim() || "";
    const finalMsg =
      fieldSummary && (!rawMsg || rawMsg === "Dữ liệu đầu vào không hợp lệ")
        ? fieldSummary
        : rawMsg || fieldSummary || `Yêu cầu thất bại (HTTP ${res.status})`;

    throw new ApiError(finalMsg, res.status, payload?.errorCode, fieldErrors);
  }

  return (payload?.data ?? null) as T;
}

export const api = {
  // ===== AUTH =====
  auth: {
    register: (body: {
      email: string;
      password: string;
      fullName: string;
      phone: string;
      role?: "CUSTOMER" | "HOST";
    }) =>
      request<AuthResponse>("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    login: (body: { email: string; password: string }) =>
      request<AuthResponse>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    logout: () => request<void>("/api/v1/auth/logout", { method: "POST" }),
    me: () => request<UserProfile>("/api/v1/auth/me"),
  },

  // ===== PUBLIC CATALOG =====
  public: {
    zones: () => request<Zone[]>("/api/v1/public/zones"),
    attractions: (params?: { zoneCode?: ZoneCode; lat?: number; lng?: number }) =>
      request<Attraction[]>(`/api/v1/public/attractions${buildQuery(params || {})}`),
    homestays: (params?: {
      zoneCode?: ZoneCode;
      keyword?: string;
      checkIn?: string;
      checkOut?: string;
      guests?: number;
      minPrice?: number;
      maxPrice?: number;
      page?: number;
      size?: number;
    }) =>
      request<PageResponse<HomestaySummary>>(
        `/api/v1/public/homestays${buildQuery(params || {})}`
      ),
    homestayBySlug: (slug: string, params?: { checkIn?: string; checkOut?: string }) =>
      request<HomestayDetail>(
        `/api/v1/public/homestays/slug/${encodeURIComponent(slug)}${buildQuery(params || {})}`
      ),
    roomCalendar: (roomId: number, params?: { fromDate?: string; toDate?: string }) =>
      request<RoomCalendarDay[]>(
        `/api/v1/public/rooms/${roomId}/calendar${buildQuery(params || {})}`
      ),
    experiences: (params?: { zoneCode?: ZoneCode; keyword?: string }) =>
      request<Experience[]>(`/api/v1/public/experiences${buildQuery(params || {})}`),
    experienceById: (id: number) =>
      request<Experience>(`/api/v1/public/experiences/${id}`),
    pricingPreview: (body: {
      roomId: number;
      checkIn: string;
      checkOut: string;
      experiences?: { experienceId: number; quantity: number }[];
      voucherCode?: string;
    }) =>
      request<PricePreviewResponse>("/api/v1/public/pricing/preview", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    pricingRules: () => request<PricingRule[]>("/api/v1/public/pricing/rules"),
    vouchers: () => request<Voucher[]>("/api/v1/public/vouchers"),
    blogs: (params?: { keyword?: string; page?: number; size?: number }) =>
      request<PageResponse<BlogPost>>(
        `/api/v1/public/blogs${buildQuery(params || {})}`
      ),
    blogBySlug: (slug: string) =>
      request<BlogPost>(`/api/v1/public/blogs/${encodeURIComponent(slug)}`),
    homestayReviews: (homestayId: number, page = 0, size = 20) =>
      request<PageResponse<Review>>(
        `/api/v1/public/homestays/${homestayId}/reviews${buildQuery({ page, size })}`
      ),
  },

  // ===== CUSTOMER BOOKING & PAYMENT & REVIEW =====
  bookings: {
    create: (body: {
      roomId: number;
      checkIn: string;
      checkOut: string;
      guests: number;
      experiences?: { experienceId: number; quantity: number }[];
      voucherCode?: string;
    }) =>
      request<Booking>("/api/v1/bookings", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    mine: (page = 0, size = 20) =>
      request<PageResponse<Booking>>(`/api/v1/bookings/me${buildQuery({ page, size })}`),
    detail: (bookingId: number) => request<Booking>(`/api/v1/bookings/${bookingId}`),
    cancel: (bookingId: number) =>
      request<Booking>(`/api/v1/bookings/${bookingId}/cancel`, { method: "POST" }),
  },

  payments: {
    createLink: (bookingId: number) =>
      request<PaymentLink>(`/api/v1/payments/create/${bookingId}`, { method: "POST" }),
    sync: (bookingId: number) =>
      request<PaymentLink>(`/api/v1/payments/sync/${bookingId}`, { method: "POST" }),
  },

  reviews: {
    create: (body: { bookingId: number; rating: number; comment: string }) =>
      request<Review>("/api/v1/reviews", {
        method: "POST",
        body: JSON.stringify(body),
      }),
  },

  // ===== HOST PORTAL =====
  host: {
    homestays: () => request<HomestaySummary[]>("/api/v1/host/homestays"),
    homestayDetail: (homestayId: number) =>
      request<HomestayDetail>(`/api/v1/host/homestays/${homestayId}`),
    createHomestay: (body: {
      zoneId: number;
      name: string;
      slug?: string;
      lat: number;
      lng: number;
    }) =>
      request<HomestaySummary>("/api/v1/host/homestays", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    createRoomType: (
      homestayId: number,
      body: { name: string; basePrice: number; maxGuests: number; amenities?: string }
    ) =>
      request<RoomTypeItem>(`/api/v1/host/homestays/${homestayId}/room-types`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    createRoom: (roomTypeId: number, body: { roomCode: string; isActive?: boolean }) =>
      request<RoomItem>(`/api/v1/host/room-types/${roomTypeId}/rooms`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    lockRoom: (
      roomId: number,
      body: { startDate: string; endDate?: string; reason: string }
    ) =>
      request<RoomLock[]>(`/api/v1/host/rooms/${roomId}/locks`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    unlockRoom: (roomId: number, lockDate: string) =>
      request<void>(
        `/api/v1/host/rooms/${roomId}/locks${buildQuery({ lockDate })}`,
        { method: "DELETE" }
      ),
    bookings: (page = 0, size = 30) =>
      request<PageResponse<Booking>>(
        `/api/v1/host/bookings${buildQuery({ page, size })}`
      ),
    checkIn: (bookingId: number) =>
      request<Booking>(`/api/v1/host/bookings/${bookingId}/check-in`, { method: "POST" }),
    checkOut: (bookingId: number) =>
      request<Booking>(`/api/v1/host/bookings/${bookingId}/check-out`, { method: "POST" }),
    noShow: (bookingId: number) =>
      request<Booking>(`/api/v1/host/bookings/${bookingId}/no-show`, { method: "POST" }),
    payouts: (page = 0, size = 30) =>
      request<PageResponse<Payout>>(`/api/v1/host/payouts${buildQuery({ page, size })}`),
  },

  // ===== ADMIN PORTAL =====
  admin: {
    homestays: (params?: {
      status?: ApprovalStatus;
      zoneCode?: ZoneCode;
      q?: string;
      page?: number;
      size?: number;
      limit?: number;
    }) =>
      request<PageResponse<HomestaySummary>>(
        `/api/v1/admin/homestays${buildQuery(params || {})}`
      ),
    updateApproval: (homestayId: number, status: ApprovalStatus) =>
      request<HomestaySummary>(
        `/api/v1/admin/homestays/${homestayId}/approval${buildQuery({ status })}`,
        { method: "PATCH" }
      ),
    payouts: (params?: {
      status?: PayoutStatus;
      q?: string;
      page?: number;
      size?: number;
      limit?: number;
    }) =>
      request<PageResponse<Payout>>(
        `/api/v1/admin/payouts${buildQuery(params || {})}`
      ),
    releasePayout: (payoutId: number) =>
      request<Payout>(`/api/v1/admin/payouts/${payoutId}/release`, {
        method: "PATCH",
      }),
    vouchers: () => request<Voucher[]>("/api/v1/admin/vouchers"),
    createVoucher: (body: {
      code: string;
      discountType: DiscountType;
      discountValue: number;
      minOrder: number;
      usageLimit: number;
      validFrom: string;
      validTo: string;
    }) =>
      request<Voucher>("/api/v1/admin/vouchers", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    deleteVoucher: (id: number) =>
      request<void>(`/api/v1/admin/vouchers/${id}`, { method: "DELETE" }),
    createBlog: (body: {
      title: string;
      slug?: string;
      metaDesc: string;
      content: string;
      recommendedHomestayIds?: number[];
    }) =>
      request<BlogPost>("/api/v1/admin/blogs", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    deleteBlog: (id: number) =>
      request<void>(`/api/v1/admin/blogs/${id}`, { method: "DELETE" }),
    users: (params?: {
      role?: Role;
      locked?: boolean;
      q?: string;
      page?: number;
      size?: number;
      limit?: number;
    }) =>
      request<PageResponse<UserProfile>>(
        `/api/v1/admin/users${buildQuery(params || {})}`
      ),
    lockUser: (id: number, locked: boolean) =>
      request<UserProfile>(
        `/api/v1/admin/users/${id}/lock${buildQuery({ locked })}`,
        { method: "PATCH" }
      ),
  },
};
