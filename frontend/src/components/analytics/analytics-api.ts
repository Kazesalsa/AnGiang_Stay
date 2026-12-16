import { API_BASE_URL, ApiError, getStoredToken } from "@/lib/api";

export interface EscrowSummary {
  totalCollected: number;
  totalRefunded: number;
  host85Total: number;
  platform15Total: number;
  experienceMarginTotal: number;
  voucherCostTotal: number;
  partnerCostTotal: number;
  platformNetRevenue: number;
  maxEscrowBalanceDiff: number;
}

export interface OverviewResponse {
  fromDate: string;
  toDate: string;
  zoneCode: string | null;
  totalAvailableRooms: number;
  totalAvailableRoomNights: number;
  occupiedRoomNights: number;
  occupancyRatePct: number;
  completedRoomRevenue: number;
  completedExperienceRevenue: number;
  gmv: number;
  adr: number;
  revpar: number;
  completedBookings: number;
  cancelledBookings: number;
  expiredBookings: number;
  cancellationRatePct: number;
  avgLeadTimeDays: number;
  funnelConversionRatePct: number;
  totalSecurityAlerts: number;
  escrow: EscrowSummary;
}

export interface DailyOccupancyRevparPoint {
  stayDate: string;
  occupiedRoomNights: number;
  availableRooms: number;
  occupancyRatePct: number;
  roomRevenue: number;
  adr: number;
  revpar: number;
  seasonTag: string;
}

export interface SeasonSummaryItem {
  seasonTag: string;
  seasonLabel: string;
  dayCount: number;
  occupiedRoomNights: number;
  avgOccupancyRatePct: number;
  avgRevpar: number;
  totalRoomRevenue: number;
}

export interface OccupancyRevparResponse {
  fromDate: string;
  toDate: string;
  zoneCode: string | null;
  dailySeries: DailyOccupancyRevparPoint[];
  seasonBreakdown: SeasonSummaryItem[];
}

export interface ZoneSummaryItem {
  zoneCode: string;
  zoneName: string;
  centerLat: number;
  centerLng: number;
  totalHomestays: number;
  totalRooms: number;
  completedBookings: number;
  cancelledBookings: number;
  occupiedRoomNights: number;
  occupancyRatePct: number;
  completedRoomRevenue: number;
  completedExperienceRevenue: number;
  gmv: number;
  revpar: number;
  avgRating: number;
}

export interface HomestayDrilldownItem {
  homestayId: number;
  homestayName: string;
  slug: string;
  zoneCode: string;
  totalRooms: number;
  completedBookings: number;
  cancelledBookings: number;
  roomRevenue: number;
  experienceRevenue: number;
  gmv: number;
  avgRating: number;
  reviewCount: number;
}

export interface FunnelStepItem {
  stepOrder: number;
  eventName: string;
  label: string;
  eventCount: number;
  uniqueSessions: number;
  conversionFromTopPct: number;
  stepConversionPct: number;
}

export interface TrafficAttributionItem {
  utmSource: string;
  uniqueSessions: number;
  pageViews: number;
  purchases: number;
  conversionRatePct: number;
  attributedGmv: number;
}

export interface DeviceBreakdownItem {
  deviceType: string;
  eventCount: number;
  uniqueSessions: number;
  purchases: number;
}

export interface FunnelTrafficResponse {
  fromDate: string;
  toDate: string;
  zoneCode: string | null;
  utmSource: string | null;
  deviceType: string | null;
  funnelSteps: FunnelStepItem[];
  trafficBySource: TrafficAttributionItem[];
  deviceBreakdown: DeviceBreakdownItem[];
}

export interface SecurityTypeSummary {
  eventType: string;
  alertCount: number;
  sharePct: number;
}

export interface SecurityDailyPoint {
  logDate: string;
  eventType: string;
  alertCount: number;
}

export interface SecurityLogItem {
  id: number;
  eventType: string;
  userId: number | null;
  roleSnapshot: string | null;
  ipAddress: string;
  targetResource: string;
  detail: string;
  createdAt: string;
}

export interface SecurityMonitorResponse {
  fromDate: string;
  toDate: string;
  totalAlerts: number;
  paymentFailedCount: number;
  paymentTotalCount: number;
  paymentErrorRatePct: number;
  abnormalCancellationCount: number;
  byType: SecurityTypeSummary[];
  dailySeries: SecurityDailyPoint[];
  recentLogs: SecurityLogItem[];
}

export interface AnalyticsFilter {
  fromDate: string;
  toDate: string;
  zoneCode: string | null;
  utmSource: string | null;
  deviceType: string | null;
  securityEventType: string | null;
}

function toQuery(params: Record<string, string | number | null | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && v !== "") {
      qs.set(k, String(v));
    }
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

async function fetchAnalytics<T>(path: string): Promise<T> {
  const headers = new Headers();
  const token = getStoredToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers,
    credentials: "include",
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as {
    success?: boolean;
    message?: string;
    errorCode?: string;
    data?: T;
  } | null;

  if (!res.ok || !json?.success || json.data === undefined) {
    throw new ApiError(
      json?.message || `Không tải được dữ liệu BI (HTTP ${res.status})`,
      res.status,
      json?.errorCode
    );
  }
  return json.data;
}

export const analyticsApi = {
  overview: (f: Pick<AnalyticsFilter, "fromDate" | "toDate" | "zoneCode">) =>
    fetchAnalytics<OverviewResponse>(
      `/api/v1/admin/analytics/overview${toQuery({
        fromDate: f.fromDate,
        toDate: f.toDate,
        zoneCode: f.zoneCode,
      })}`
    ),

  occupancyRevpar: (f: Pick<AnalyticsFilter, "fromDate" | "toDate" | "zoneCode">) =>
    fetchAnalytics<OccupancyRevparResponse>(
      `/api/v1/admin/analytics/occupancy-revpar${toQuery({
        fromDate: f.fromDate,
        toDate: f.toDate,
        zoneCode: f.zoneCode,
      })}`
    ),

  zones: (f: Pick<AnalyticsFilter, "fromDate" | "toDate">) =>
    fetchAnalytics<ZoneSummaryItem[]>(
      `/api/v1/admin/analytics/zones${toQuery({
        fromDate: f.fromDate,
        toDate: f.toDate,
      })}`
    ),

  zoneHomestays: (zoneCode: string, f: Pick<AnalyticsFilter, "fromDate" | "toDate">) =>
    fetchAnalytics<HomestayDrilldownItem[]>(
      `/api/v1/admin/analytics/zones/${encodeURIComponent(zoneCode)}/homestays${toQuery({
        fromDate: f.fromDate,
        toDate: f.toDate,
      })}`
    ),

  funnelTraffic: (
    f: Pick<AnalyticsFilter, "fromDate" | "toDate" | "zoneCode" | "utmSource" | "deviceType">
  ) =>
    fetchAnalytics<FunnelTrafficResponse>(
      `/api/v1/admin/analytics/funnel-traffic${toQuery({
        fromDate: f.fromDate,
        toDate: f.toDate,
        zoneCode: f.zoneCode,
        utmSource: f.utmSource,
        deviceType: f.deviceType,
      })}`
    ),

  security: (f: Pick<AnalyticsFilter, "fromDate" | "toDate" | "securityEventType">) =>
    fetchAnalytics<SecurityMonitorResponse>(
      `/api/v1/admin/analytics/security${toQuery({
        fromDate: f.fromDate,
        toDate: f.toDate,
        eventType: f.securityEventType,
        limit: 30,
      })}`
    ),
};

export function formatCompactVnd(amount: number): string {
  if (!Number.isFinite(amount)) return "0đ";
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(2)} tỷ`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1)} tr`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000).toLocaleString("vi-VN")}k`;
  }
  return `${sign}${Math.round(abs).toLocaleString("vi-VN")}đ`;
}

export const ZONE_LABELS: Record<string, string> = {
  CHAU_DOC: "Châu Đốc – Núi Sam",
  TINH_BIEN: "Tịnh Biên – Trà Sư",
  TRI_TON: "Tri Tôn – Tà Pạ",
  LONG_XUYEN: "Long Xuyên – Cù Lao",
};

export const UTM_LABELS: Record<string, string> = {
  organic_seo: "Organic SEO (Google / Blog)",
  facebook: "Facebook Ads / Fanpage",
  tiktok: "TikTok Travel",
  direct: "Truy cập trực tiếp (Direct)",
  youtube: "YouTube Review",
  email: "Email Automation",
};

export const SECURITY_LABELS: Record<string, string> = {
  BRUTE_FORCE: "Brute-force đăng nhập",
  WEBHOOK_SIGNATURE_ERROR: "Sai chữ ký Webhook",
  BOOKING_SPAM: "Spam giữ chỗ phòng",
  ABNORMAL_CANCELLATION: "Hủy đơn bất thường",
  UNAUTHORIZED_ACCESS: "Truy cập trái phép",
};
