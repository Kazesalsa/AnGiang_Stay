import { buildQuery, request } from "@/lib/api";

export interface OverviewResponse {
  occupancyRatePct: number;
  occupiedRoomNights: number;
  totalAvailableRoomNights: number;
  revpar: number;
  adr: number;
  gmv: number;
  completedBookings: number;
  cancellationRatePct: number;
  funnelConversionRatePct: number;
  totalSecurityAlerts: number;
  escrow: {
    totalCollected: number;
    totalRefunded: number;
    host85Total: number;
    voucherCostTotal: number;
    partnerCostTotal: number;
    platformNetRevenue: number;
  };
}
export interface OccupancyRevparResponse {
  dailySeries: {
    stayDate: string;
    occupiedRoomNights: number;
    availableRooms: number;
    occupancyRatePct: number;
    roomRevenue: number;
    adr: number;
    revpar: number;
    seasonTag: string;
  }[];
  seasonBreakdown: {
    seasonTag: string;
    seasonLabel: string;
    occupiedRoomNights: number;
    avgOccupancyRatePct: number;
    avgRevpar: number;
  }[];
}
export interface ZoneSummaryItem {
  zoneCode: string;
  zoneName: string;
  centerLat: number;
  centerLng: number;
  totalHomestays: number;
  totalRooms: number;
  occupancyRatePct: number;
  gmv: number;
  revpar: number;
  avgRating: number;
}
export interface HomestayDrilldownItem {
  homestayId: number;
  homestayName: string;
  slug?: string;
  totalRooms: number;
  completedBookings: number;
  gmv: number;
  avgRating: number;
  reviewCount: number;
}
export interface FunnelTrafficResponse {
  funnelSteps: {
    label: string;
    uniqueSessions: number;
    conversionFromTopPct: number;
    stepConversionPct: number;
  }[];
  trafficBySource: {
    utmSource: string;
    uniqueSessions: number;
    pageViews: number;
    purchases: number;
    conversionRatePct: number;
    attributedGmv: number;
  }[];
  trafficByCampaign?: {
    utmCampaign: string;
    uniqueSessions: number;
    pageViews: number;
    purchases: number;
    conversionRatePct: number;
  }[];
  deviceBreakdown: { deviceType: string; uniqueSessions: number; purchases: number }[];
}
export type RiskLevel = "NORMAL" | "WARNING" | "CRITICAL";
export interface AffiliateReportItem {
  id: number;
  code: string;
  channel: string;
  clickCount: number;
  completedBookings: number;
  conversionRatePct: number;
  totalGmv: number;
}
export interface SecurityMonitorResponse {
  paymentFailedCount: number;
  paymentTotalCount: number;
  paymentErrorRatePct: number;
  byType: { eventType: string; alertCount: number; sharePct: number }[];
  dailySeries?: { logDate: string; eventType: string; alertCount: number }[];
  paymentErrorDaily?: {
    metricDate: string;
    failedPayments: number;
    totalPayments: number;
    errorRatePct: number;
  }[];
  riskSummary?: {
    key: string;
    label: string;
    value: string;
    riskLevel: RiskLevel;
    detail: string;
  }[];
  suspiciousAccounts?: {
    userId: number;
    fullName: string;
    email: string;
    cancelledCount: number;
    riskLevel: RiskLevel;
  }[];
  suspiciousSessions?: {
    sessionId: string;
    utmSource: string;
    deviceType: string;
    eventCount: number;
    riskLevel: RiskLevel;
  }[];
  recentLogs: {
    id: number;
    eventType: string;
    ipAddress: string;
    targetResource: string;
    detail: string;
    createdAt: string;
  }[];
}
export interface AnalyticsFilter {
  fromDate: string;
  toDate: string;
  zoneCode: string | null;
  utmSource: string | null;
  deviceType: string | null;
  securityEventType: string | null;
}

const get = <T>(p: string, q: Record<string, unknown>) =>
  request<T>(`/api/v1/admin/analytics${p}${buildQuery(q)}`);
export const analyticsApi = {
  overview: (f: AnalyticsFilter) =>
    get<OverviewResponse>("/overview", {
      fromDate: f.fromDate,
      toDate: f.toDate,
      zoneCode: f.zoneCode,
      utmSource: f.utmSource,
      deviceType: f.deviceType,
    }),
  occupancyRevpar: (f: AnalyticsFilter) =>
    get<OccupancyRevparResponse>("/occupancy-revpar", {
      fromDate: f.fromDate,
      toDate: f.toDate,
      zoneCode: f.zoneCode,
    }),
  zones: (f: AnalyticsFilter) =>
    get<ZoneSummaryItem[]>("/zones", { fromDate: f.fromDate, toDate: f.toDate }),
  zoneHomestays: (zone: string, f: AnalyticsFilter) =>
    get<HomestayDrilldownItem[]>(`/zones/${encodeURIComponent(zone)}/homestays`, {
      fromDate: f.fromDate,
      toDate: f.toDate,
    }),
  funnelTraffic: (f: AnalyticsFilter) =>
    get<FunnelTrafficResponse>("/funnel-traffic", {
      fromDate: f.fromDate,
      toDate: f.toDate,
      zoneCode: f.zoneCode,
      utmSource: f.utmSource,
      deviceType: f.deviceType,
    }),
  security: (f: AnalyticsFilter) =>
    get<SecurityMonitorResponse>("/security", {
      fromDate: f.fromDate,
      toDate: f.toDate,
      eventType: f.securityEventType,
      limit: 30,
    }),
  affiliates: () => request<AffiliateReportItem[]>("/api/v1/admin/affiliates"),
};

/** Escape dữ liệu động trước khi chèn vào tooltip HTML của ECharts / Leaflet. */
export const esc = (v: unknown): string =>
  String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function formatCompactVnd(amount: number): string {
  if (!Number.isFinite(amount)) return "0đ";
  const abs = Math.abs(amount),
    s = amount < 0 ? "-" : "";
  if (abs >= 1e9) return `${s}${(abs / 1e9).toFixed(2)} tỷ`;
  if (abs >= 1e6) return `${s}${(abs / 1e6).toFixed(1)} tr`;
  if (abs >= 1e3) return `${s}${Math.round(abs / 1e3).toLocaleString("vi-VN")}k`;
  return `${s}${Math.round(abs).toLocaleString("vi-VN")}đ`;
}

export const ZONE_LABELS: Record<string, string> = {
  CHAU_DOC: "Châu Đốc – Núi Sam",
  TINH_BIEN: "Tịnh Biên – Trà Sư",
  TRI_TON: "Tri Tôn – Tà Pạ",
  LONG_XUYEN: "Long Xuyên – Cù Lao",
};
export const UTM_LABELS: Record<string, string> = {
  organic_seo: "Organic SEO (Google / Blog)",
  facebook: "Facebook Fanpage / Cộng đồng",
  tiktok: "TikTok Travel",
  direct: "Truy cập trực tiếp (Direct)",
  youtube: "YouTube Review",
  email: "Email Automation",
  affiliate: "Đối tác Affiliate",
};
export const SEASON_HOLIDAY_RANGES: Record<string, { from: string; to: string; label: string }> = {
  TET: { from: "2026-02-14", to: "2026-02-22", label: "Tết Nguyên Đán (14/02 – 22/02)" },
  HOLIDAY_30_4: { from: "2026-04-30", to: "2026-05-01", label: "Lễ 30/04 – 01/05" },
  VIA_BA: { from: "2026-06-06", to: "2026-06-12", label: "Lễ Vía Bà Chúa Xứ (06/06 – 12/06)" },
};
export const SECURITY_LABELS: Record<string, string> = {
  BRUTE_FORCE: "Brute-force đăng nhập",
  WEBHOOK_SIGNATURE_ERROR: "Sai chữ ký Webhook",
  BOOKING_SPAM: "Spam giữ chỗ phòng",
  ABNORMAL_CANCELLATION: "Hủy đơn bất thường",
  UNAUTHORIZED_ACCESS: "Truy cập trái phép",
};
