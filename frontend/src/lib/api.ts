import type {
  ApiResponse,
  ApprovalStatus,
  Attraction,
  AuthResponse,
  BlogPost,
  Booking,
  BookingStatus,
  ContractInfo,
  ContractVerifyResult,
  DiscountType,
  Experience,
  HomestayDetail,
  HomestayInput,
  HomestaySummary,
  PageResponse,
  PaymentLink,
  Payout,
  PayoutStatus,
  PayoutSummary,
  PricePreviewResponse,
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

// Production: cùng origin (nginx hoặc Vercel rewrite proxy /api). Dev: Spring Boot cục bộ.
const DEV_API = process.env.NODE_ENV === "production" ? "" : "http://localhost:8081";
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_PROXY === "1"
    ? ""
    : (process.env.NEXT_PUBLIC_API_URL ?? DEV_API);
export const SERVER_API_BASE_URL = (
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8081"
).replace("://localhost", "://127.0.0.1");

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public errorCode?: string | null,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
  }
  get code() {
    return this.errorCode;
  }
  get errors() {
    return this.fieldErrors;
  }
}

// Phiên nằm ở HttpOnly cookie; token chỉ giữ trong bộ nhớ (KHÔNG localStorage/sessionStorage).
let memoryToken: string | null = null;
if (typeof window !== "undefined") {
  try {
    window.localStorage.removeItem("ag_access_token");
  } catch {
    /* ignore */
  }
}
export const getStoredToken = () => memoryToken;
export const setStoredToken = (token: string | null) => {
  memoryToken = token;
};

export function buildQuery(params: Record<string, unknown>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  const s = qs.toString();
  return s ? `?${s}` : "";
}

const HTTP_FALLBACK: Record<number, string> = {
  401: "Phiên đăng nhập đã hết hạn hoặc chưa đăng nhập. Vui lòng đăng nhập lại.",
  403: "Bạn không có quyền thực hiện thao tác này.",
};

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  if (!headers.has("Content-Type") && options.body && !isFormData)
    headers.set("Content-Type", "application/json");
  if (memoryToken && !headers.has("Authorization"))
    headers.set("Authorization", `Bearer ${memoryToken}`);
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
      "Không thể kết nối máy chủ Backend. Vui lòng thử lại sau.",
      0,
      "NETWORK_ERROR",
    );
  }
  const payload = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!res.ok || (payload && !payload.success)) {
    const data = payload?.data as unknown;
    const raw =
      payload?.errors ?? (data && typeof data === "object" && !Array.isArray(data) ? data : null);
    const entries = Object.entries((raw ?? {}) as Record<string, unknown>).filter(
      ([, v]) => typeof v === "string" && v.trim(),
    ) as [string, string][];
    const fieldErrors = entries.length ? Object.fromEntries(entries) : undefined;
    const summary = fieldErrors ? Object.values(fieldErrors).join(" • ") : "";
    const msg = payload?.message?.trim() || "";
    const finalMsg =
      summary && (!msg || msg === "Dữ liệu đầu vào không hợp lệ")
        ? summary
        : msg || summary || HTTP_FALLBACK[res.status] || `Yêu cầu thất bại (HTTP ${res.status})`;
    throw new ApiError(finalMsg, res.status, payload?.errorCode, fieldErrors);
  }
  return (payload?.data ?? null) as T;
}

type Q = Record<string, unknown>;
type ExpLine = { experienceId: number; quantity: number };
type RtBody = { name: string; basePrice: number; maxGuests: number; amenities?: string };
type RoomBody = { roomCode: string; isActive?: boolean };
type Page = { page?: number; size?: number; limit?: number };
const get = <T>(p: string, q?: Q) => request<T>(p + (q ? buildQuery(q) : ""));
const send = <T>(method: string, p: string, body?: unknown, q?: Q) =>
  request<T>(p + (q ? buildQuery(q) : ""), {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const post = <T>(p: string, body?: unknown) => send<T>("POST", p, body);
const del = (p: string, q?: Q) => send<void>("DELETE", p, undefined, q);

export const api = {
  auth: {
    register: (b: {
      email: string;
      password: string;
      fullName: string;
      phone: string;
      role?: "CUSTOMER" | "HOST";
    }) => post<AuthResponse>("/api/v1/auth/register", b),
    login: (b: { email: string; password: string }) => post<AuthResponse>("/api/v1/auth/login", b),
    logout: () => post<void>("/api/v1/auth/logout"),
    me: () => get<UserProfile>("/api/v1/auth/me"),
    updateMe: (b: { fullName: string; phone: string }) =>
      send<UserProfile>("PUT", "/api/v1/auth/me", b),
    changePassword: (b: { currentPassword: string; newPassword: string }) =>
      send<AuthResponse>("PUT", "/api/v1/auth/password", b),
  },
  public: {
    zones: () => get<Zone[]>("/api/v1/public/zones"),
    attractions: (q?: { zoneCode?: ZoneCode; lat?: number; lng?: number }) =>
      get<Attraction[]>("/api/v1/public/attractions", q),
    homestays: (q?: {
      zoneCode?: ZoneCode;
      keyword?: string;
      checkIn?: string;
      checkOut?: string;
      guests?: number;
      minPrice?: number;
      maxPrice?: number;
      sort?: string;
      page?: number;
      size?: number;
    }) => get<PageResponse<HomestaySummary>>("/api/v1/public/homestays", q),
    homestayBySlug: (slug: string, q?: { checkIn?: string; checkOut?: string }) =>
      get<HomestayDetail>(`/api/v1/public/homestays/slug/${encodeURIComponent(slug)}`, q),
    roomCalendar: (roomId: number, q?: { fromDate?: string; toDate?: string }) =>
      get<RoomCalendarDay[]>(`/api/v1/public/rooms/${roomId}/calendar`, q),
    experiences: (q?: { zoneCode?: ZoneCode; keyword?: string }) =>
      get<Experience[]>("/api/v1/public/experiences", q),
    pricingPreview: (b: {
      roomId: number;
      checkIn: string;
      checkOut: string;
      experiences?: ExpLine[];
      voucherCode?: string;
    }) => post<PricePreviewResponse>("/api/v1/public/pricing/preview", b),
    vouchers: () => get<Voucher[]>("/api/v1/public/vouchers"),
    blogs: (q?: { keyword?: string; page?: number; size?: number }) =>
      get<PageResponse<BlogPost>>("/api/v1/public/blogs", q),
    homestayReviews: (homestayId: number, page = 0, size = 5) =>
      get<PageResponse<Review>>(`/api/v1/public/homestays/${homestayId}/reviews`, { page, size }),
    verifyContract: (token: string) =>
      get<ContractVerifyResult>(`/api/v1/public/contracts/verify/${encodeURIComponent(token)}`),
  },
  bookings: {
    create: (b: {
      roomId: number;
      checkIn: string;
      checkOut: string;
      guests: number;
      experiences?: ExpLine[];
      voucherCode?: string;
      utmSource?: string;
      utmMedium?: string;
      utmCampaign?: string;
      affiliateCode?: string;
      sessionId?: string;
      deviceType?: string;
    }) => post<Booking>("/api/v1/bookings", b),
    mine: (page = 0, size = 20) =>
      get<PageResponse<Booking>>("/api/v1/bookings/me", { page, size }),
    detail: (id: number) => get<Booking>(`/api/v1/bookings/${id}`),
    contract: (id: number) => get<ContractInfo>(`/api/v1/bookings/${id}/contract`),
    cancel: (id: number) => post<Booking>(`/api/v1/bookings/${id}/cancel`),
  },
  payments: {
    createLink: (bookingId: number) => post<PaymentLink>(`/api/v1/payments/create/${bookingId}`),
    sync: (bookingId: number) => post<PaymentLink>(`/api/v1/payments/sync/${bookingId}`),
  },
  reviews: {
    create: (b: { bookingId: number; rating: number; comment: string }) =>
      post<Review>("/api/v1/reviews", b),
  },
  // HOST PORTAL (chỉ vai trò HOST)
  host: {
    homestays: () => get<HomestaySummary[]>("/api/v1/host/homestays"),
    homestayDetail: (id: number) => get<HomestayDetail>(`/api/v1/host/homestays/${id}`),
    createHomestay: (b: HomestayInput) => post<HomestaySummary>("/api/v1/host/homestays", b),
    updateHomestay: (id: number, b: HomestayInput) =>
      send<HomestaySummary>("PUT", `/api/v1/host/homestays/${id}`, b),
    submitHomestay: (id: number) =>
      post<HomestaySummary>(`/api/v1/host/homestays/${id}/submit`),
    uploadImage: (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      return request<{ url: string }>("/api/v1/host/media/upload", { method: "POST", body: fd });
    },
    createRoomType: (homestayId: number, b: RtBody) =>
      post<RoomTypeItem>(`/api/v1/host/homestays/${homestayId}/room-types`, b),
    updateRoomType: (id: number, b: RtBody) =>
      send<RoomTypeItem>("PUT", `/api/v1/host/room-types/${id}`, b),
    deleteRoomType: (id: number) => del(`/api/v1/host/room-types/${id}`),
    createRoom: (roomTypeId: number, b: RoomBody) =>
      post<RoomItem>(`/api/v1/host/room-types/${roomTypeId}/rooms`, b),
    updateRoom: (id: number, b: RoomBody) => send<RoomItem>("PUT", `/api/v1/host/rooms/${id}`, b),
    deleteRoom: (id: number) => del(`/api/v1/host/rooms/${id}`),
    lockRoom: (roomId: number, b: { startDate: string; endDate?: string; reason: string }) =>
      post<RoomLock[]>(`/api/v1/host/rooms/${roomId}/locks`, b),
    unlockRoom: (roomId: number, lockDate: string) =>
      del(`/api/v1/host/rooms/${roomId}/locks`, { lockDate }),
    bookings: (q: { status?: BookingStatus; q?: string; page?: number; size?: number } = {}) =>
      get<PageResponse<Booking>>("/api/v1/host/bookings", q),
    checkIn: (id: number) => post<Booking>(`/api/v1/host/bookings/${id}/check-in`),
    checkOut: (id: number) => post<Booking>(`/api/v1/host/bookings/${id}/check-out`),
    noShow: (id: number) => post<Booking>(`/api/v1/host/bookings/${id}/no-show`),
    payoutSummary: () => get<PayoutSummary>("/api/v1/host/payouts/summary"),
    payouts: (page = 0, size = 15) =>
      get<PageResponse<Payout>>("/api/v1/host/payouts", { page, size }),
  },
  // ADMIN PORTAL (chỉ gọi /api/v1/admin/**)
  admin: {
    homestays: (q?: { status?: ApprovalStatus; zoneCode?: ZoneCode; q?: string } & Page) =>
      get<PageResponse<HomestaySummary>>("/api/v1/admin/homestays", q),
    homestayDetail: (id: number) => get<HomestayDetail>(`/api/v1/admin/homestays/${id}`),
    updateApproval: (id: number, status: ApprovalStatus) =>
      send<HomestaySummary>("PATCH", `/api/v1/admin/homestays/${id}/approval`, undefined, {
        status,
      }),
    uploadImage: (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      return request<{ url: string }>("/api/v1/admin/media/upload", { method: "POST", body: fd });
    },
    payouts: (q?: { status?: PayoutStatus; q?: string } & Page) =>
      get<PageResponse<Payout>>("/api/v1/admin/payouts", q),
    releasePayout: (id: number) => send<Payout>("PATCH", `/api/v1/admin/payouts/${id}/release`),
    vouchers: () => get<Voucher[]>("/api/v1/admin/vouchers"),
    createVoucher: (b: {
      code: string;
      discountType: DiscountType;
      discountValue: number;
      minOrder: number;
      usageLimit: number;
      validFrom: string;
      validTo: string;
    }) => post<Voucher>("/api/v1/admin/vouchers", b),
    deleteVoucher: (id: number) => del(`/api/v1/admin/vouchers/${id}`),
    blogs: (q?: { keyword?: string; published?: boolean } & Page) =>
      get<PageResponse<BlogPost>>("/api/v1/admin/blogs", q),
    blogDetail: (id: number) => get<BlogPost>(`/api/v1/admin/blogs/${id}`),
    createBlog: (b: {
      title: string;
      slug?: string;
      metaDesc: string;
      content: string;
      coverImageUrl?: string;
      isPublished?: boolean;
      recommendedHomestayIds?: number[];
    }) => post<BlogPost>("/api/v1/admin/blogs", b),
    updateBlog: (
      id: number,
      b: {
        title: string;
        slug?: string;
        metaDesc: string;
        content: string;
        coverImageUrl?: string;
        isPublished?: boolean;
        recommendedHomestayIds?: number[];
      },
    ) => send<BlogPost>("PUT", `/api/v1/admin/blogs/${id}`, b),
    setBlogVisibility: (id: number, published: boolean) =>
      send<BlogPost>("PATCH", `/api/v1/admin/blogs/${id}/visibility`, undefined, { published }),
    deleteBlog: (id: number) => del(`/api/v1/admin/blogs/${id}`),
    users: (q?: { role?: Role; locked?: boolean; q?: string } & Page) =>
      get<PageResponse<UserProfile>>("/api/v1/admin/users", q),
    lockUser: (id: number, locked: boolean) =>
      send<UserProfile>("PATCH", `/api/v1/admin/users/${id}/lock`, undefined, { locked }),
  },
};
