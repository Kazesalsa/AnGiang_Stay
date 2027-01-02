"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { EChartsCoreOption } from "echarts";
import {
  Activity,
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Filter,
  Globe,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { DataTable } from "@/components/portal/PortalKit";
import { formatVnd, toIsoDate } from "@/lib/format";
import {
  analyticsApi,
  esc,
  formatCompactVnd,
  SEASON_HOLIDAY_RANGES,
  SECURITY_LABELS,
  UTM_LABELS,
  ZONE_LABELS,
  type AffiliateReportItem,
  type AnalyticsFilter,
  type FunnelTrafficResponse,
  type HomestayDrilldownItem,
  type OccupancyRevparResponse,
  type OverviewResponse,
  type RiskLevel,
  type SecurityMonitorResponse,
  type ZoneSummaryItem,
} from "./analytics-api";
import { EChartBox } from "./EChartBox";
import { ZoneGeoMap } from "./ZoneGeoMap";

const buildPresets = (now: Date) => {
  const y = now.getFullYear();
  return [
    { label: "6 tháng đầu năm", from: "2026-01-01", to: "2026-06-30" },
    { label: "Quý 1", from: "2026-01-01", to: "2026-03-31" },
    { label: "Quý 2 (Mùa Vía Bà)", from: "2026-04-01", to: "2026-06-30" },
    { label: "Cả năm 2026", from: "2026-01-01", to: "2026-12-31" },
    {
      label: "Tháng hiện tại",
      from: toIsoDate(new Date(y, now.getMonth(), 1)),
      to: toIsoDate(new Date(y, now.getMonth() + 1, 0)),
    },
  ];
};
const SEASON_COLORS: Record<string, string> = {
  VIA_BA: "#b45309",
  TET: "#be123c",
  HOLIDAY_30_4: "#7c3aed",
  WEEKEND: "#1c3d31",
  WEEKDAY: "#64748b",
};
const BAR_COLORS: Record<string, string> = {
  VIA_BA: "#d4af37",
  TET: "#e11d48",
  HOLIDAY_30_4: "#7c3aed",
};
const DEVICE_LABELS: Record<string, string> = {
  MOBILE: "Điện thoại",
  DESKTOP: "Máy tính",
  TABLET: "Máy tính bảng",
};
const CARD = "bg-white rounded-2xl p-5 sm:p-6 border border-black/10 space-y-4";
const INPUT = "text-xs px-3 py-2 rounded-xl border border-black/15 bg-[#faf8f5] text-[#1c3d31]";
const CHIPS = {
  zoneCode: ["bg-amber-100 text-amber-900", ZONE_LABELS],
  utmSource: ["bg-emerald-100 text-emerald-900", UTM_LABELS],
  deviceType: ["bg-sky-100 text-sky-900", DEVICE_LABELS],
  securityEventType: ["bg-rose-100 text-rose-900", SECURITY_LABELS],
} as const;
const AXIS = { color: "#6b7280", fontSize: 12 },
  SPLIT = { lineStyle: { color: "#f3f4f6" } };
const TOOLTIP = {
  backgroundColor: "#1c3d31",
  borderColor: "#d4af37",
  textStyle: { color: "#ffffff", fontSize: 12 },
};
const safeNum = (n: unknown) => {
  const v = Number(n);
  return Number.isFinite(v) ? v : 0;
};
const vi = (n: unknown) => safeNum(n).toLocaleString("vi-VN");
const pct = (n: unknown) => `${safeNum(n)}%`;
const RISK_LABEL: Record<RiskLevel, string> = {
  CRITICAL: "Nghiêm trọng",
  WARNING: "Cảnh báo",
  NORMAL: "Bình thường",
};
const eventRisk = (eventType: string): RiskLevel =>
  eventType === "WEBHOOK_SIGNATURE_ERROR" || eventType === "BRUTE_FORCE"
    ? "CRITICAL"
    : eventType === "UNAUTHORIZED_ACCESS" || eventType === "ABNORMAL_CANCELLATION"
      ? "WARNING"
      : "NORMAL";
const tipHtml = (title: string, lines: string[]) =>
  `<div style="min-width:190px;line-height:1.5"><div style="font-weight:700;color:#f0d870;margin-bottom:4px">${esc(title)}</div>${lines.map((l) => `<div>${l}</div>`).join("")}</div>`;
const idxOf = (p: unknown) =>
  ((Array.isArray(p) ? p[0] : p) as { dataIndex?: number } | undefined)?.dataIndex ?? 0;
const pick = (on: boolean, any: boolean, base: string) => (on ? "#d4af37" : any ? "#cbd5e1" : base);
type UtmRow = {
  key: string;
  name: string;
  uniqueSessions: number;
  pageViews: number;
  purchases: number;
  conversionRatePct: number;
  attributedGmv?: number;
};

/** Dựng ECharts bar option (dọc/ngang) dùng chung cho Nguồn khách & Giám sát an toàn. */
function buildBarOption(cfg: {
  horizontal?: boolean;
  name: string;
  categories: string[];
  data: Record<string, unknown>[];
  grid: Record<string, number>;
  barMaxWidth: number;
  tooltip?: Record<string, unknown>;
  formatter: (idx: number) => string;
  valAxisFmt?: (v: number) => string;
  catAxisStyle?: Record<string, unknown>;
}): EChartsCoreOption {
  const valAxis = {
    type: "value",
    splitLine: SPLIT,
    axisLabel: cfg.valAxisFmt ? { ...AXIS, formatter: cfg.valAxisFmt } : AXIS,
  };
  const catAxis = { type: "category", data: cfg.categories, axisLabel: cfg.catAxisStyle ?? AXIS };
  return {
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      ...TOOLTIP,
      ...cfg.tooltip,
      formatter: (p: unknown) => cfg.formatter(idxOf(p)),
    },
    grid: cfg.grid,
    xAxis: cfg.horizontal ? valAxis : catAxis,
    yAxis: cfg.horizontal ? catAxis : valAxis,
    series: [{ name: cfg.name, type: "bar", barMaxWidth: cfg.barMaxWidth, data: cfg.data }],
  };
}

export function AnalyticsSlot() {
  const presets = useMemo(() => buildPresets(new Date()), []);
  const defaultFilter = useMemo<AnalyticsFilter>(
    () => ({
      fromDate: presets[0].from,
      toDate: presets[0].to,
      zoneCode: null,
      utmSource: null,
      deviceType: null,
      securityEventType: null,
    }),
    [presets],
  );
  const [filter, setFilter] = useState<AnalyticsFilter>(defaultFilter);
  const [pendingCount, setPendingCount] = useState(0);
  const [reloadTick, setReloadTick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<
    Partial<{
      overview: OverviewResponse;
      occ: OccupancyRevparResponse;
      zones: ZoneSummaryItem[];
      funnel: FunnelTrafficResponse;
      security: SecurityMonitorResponse;
      affiliates: AffiliateReportItem[];
    }>
  >({});
  const [secChartTab, setSecChartTab] = useState<"type" | "daily">("type");
  const [secTableTab, setSecTableTab] = useState<"logs" | "accounts" | "sessions">("logs");
  const [drill, setDrill] = useState<HomestayDrilldownItem[]>([]);
  const [drillLoading, setDrillLoading] = useState(false);
  const loading = pendingCount > 0;

  const { fromDate, toDate, zoneCode, utmSource, deviceType, securityEventType } = filter;

  const handleLoadError = useCallback((err: unknown) => {
    setError(
      err instanceof Error
        ? err.message
        : "Không tải được dữ liệu thống kê. Vui lòng thử làm mới lại.",
    );
  }, []);

  // Effect 1: overview + funnel (phụ thuộc ngày, phân khu, kênh UTM, thiết bị)
  useEffect(() => {
    let cancelled = false;
    const f: AnalyticsFilter = {
      fromDate,
      toDate,
      zoneCode,
      utmSource,
      deviceType,
      securityEventType: null,
    };
    setPendingCount((c) => c + 1);
    setError(null);
    Promise.all([analyticsApi.overview(f), analyticsApi.funnelTraffic(f)])
      .then(([overview, funnel]) => {
        if (!cancelled) setData((prev) => ({ ...prev, overview, funnel }));
      })
      .catch((err) => {
        if (!cancelled) handleLoadError(err);
      })
      .finally(() => setPendingCount((c) => Math.max(0, c - 1)));
    return () => {
      cancelled = true;
    };
  }, [fromDate, toDate, zoneCode, utmSource, deviceType, reloadTick, handleLoadError]);

  // Effect 2: occupancy & RevPAR (phụ thuộc ngày, phân khu)
  useEffect(() => {
    let cancelled = false;
    const f: AnalyticsFilter = {
      fromDate,
      toDate,
      zoneCode,
      utmSource: null,
      deviceType: null,
      securityEventType: null,
    };
    setPendingCount((c) => c + 1);
    analyticsApi
      .occupancyRevpar(f)
      .then((occ) => {
        if (!cancelled) setData((prev) => ({ ...prev, occ }));
      })
      .catch((err) => {
        if (!cancelled) handleLoadError(err);
      })
      .finally(() => setPendingCount((c) => Math.max(0, c - 1)));
    return () => {
      cancelled = true;
    };
  }, [fromDate, toDate, zoneCode, reloadTick, handleLoadError]);

  // Effect 3: bản đồ 4 phân khu (phụ thuộc ngày)
  useEffect(() => {
    let cancelled = false;
    const f: AnalyticsFilter = {
      fromDate,
      toDate,
      zoneCode: null,
      utmSource: null,
      deviceType: null,
      securityEventType: null,
    };
    setPendingCount((c) => c + 1);
    analyticsApi
      .zones(f)
      .then((zones) => {
        if (!cancelled) setData((prev) => ({ ...prev, zones }));
      })
      .catch((err) => {
        if (!cancelled) handleLoadError(err);
      })
      .finally(() => setPendingCount((c) => Math.max(0, c - 1)));
    return () => {
      cancelled = true;
    };
  }, [fromDate, toDate, reloadTick, handleLoadError]);

  // Effect 4: drill-down Homestay theo phân khu (phụ thuộc ngày, phân khu)
  useEffect(() => {
    if (!zoneCode) {
      setDrill([]);
      setDrillLoading(false);
      return;
    }
    let cancelled = false;
    const f: AnalyticsFilter = {
      fromDate,
      toDate,
      zoneCode,
      utmSource: null,
      deviceType: null,
      securityEventType: null,
    };
    setDrillLoading(true);
    analyticsApi
      .zoneHomestays(zoneCode, f)
      .then((rows) => {
        if (!cancelled) setDrill(rows);
      })
      .catch(() => {
        if (!cancelled) setDrill([]);
      })
      .finally(() => {
        if (!cancelled) setDrillLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [zoneCode, fromDate, toDate, reloadTick]);

  // Effect 5: giám sát an toàn (phụ thuộc ngày, loại sự kiện bảo mật)
  useEffect(() => {
    let cancelled = false;
    const f: AnalyticsFilter = {
      fromDate,
      toDate,
      zoneCode: null,
      utmSource: null,
      deviceType: null,
      securityEventType,
    };
    setPendingCount((c) => c + 1);
    analyticsApi
      .security(f)
      .then((security) => {
        if (!cancelled) setData((prev) => ({ ...prev, security }));
      })
      .catch((err) => {
        if (!cancelled) handleLoadError(err);
      })
      .finally(() => setPendingCount((c) => Math.max(0, c - 1)));
    return () => {
      cancelled = true;
    };
  }, [fromDate, toDate, securityEventType, reloadTick, handleLoadError]);

  // Effect 6: hiệu quả Affiliate (chỉ tải 1 lần khi mount hoặc khi bấm Làm mới)
  useEffect(() => {
    let cancelled = false;
    analyticsApi
      .affiliates()
      .then((affiliates) => {
        if (!cancelled) setData((prev) => ({ ...prev, affiliates }));
      })
      .catch(() => {
        if (!cancelled) setData((prev) => ({ ...prev, affiliates: [] }));
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const patch = useCallback(
    (p: Partial<AnalyticsFilter>) => setFilter((prev) => ({ ...prev, ...p })),
    [],
  );
  const toggle = useCallback(
    (k: keyof typeof CHIPS, v: string) => setFilter((p) => ({ ...p, [k]: p[k] === v ? null : v })),
    [],
  );

  const { overview: o, occ, zones, funnel, security, affiliates } = data;
  const activeChips = (Object.keys(CHIPS) as (keyof typeof CHIPS)[]).filter((k) => filter[k]);
  const activeHolidayKey = Object.keys(SEASON_HOLIDAY_RANGES).find(
    (k) =>
      filter.fromDate === SEASON_HOLIDAY_RANGES[k].from &&
      filter.toDate === SEASON_HOLIDAY_RANGES[k].to,
  );
  const customDateActive =
    filter.fromDate !== defaultFilter.fromDate || filter.toDate !== defaultFilter.toDate;
  const hasCrossFilter = activeChips.length > 0 || customDateActive;
  const utmOptions = useMemo(() => {
    const entries: [string, string][] = Object.entries(UTM_LABELS);
    const seen = new Set(entries.map(([k]) => k));
    for (const s of funnel?.trafficBySource ?? []) {
      if (s.utmSource && !seen.has(s.utmSource)) {
        seen.add(s.utmSource);
        entries.push([s.utmSource, s.utmSource]);
      }
    }
    return entries;
  }, [funnel?.trafficBySource]);

  const occOption = useMemo<EChartsCoreOption>(() => {
    const s = occ?.dailySeries ?? [];
    return {
      tooltip: {
        trigger: "axis",
        ...TOOLTIP,
        formatter: (p: unknown) => {
          const pt = s[idxOf(p)];
          return pt
            ? tipHtml(pt.stayDate, [
                `Công suất phòng: <b>${pct(pt.occupancyRatePct)}</b> (${vi(pt.occupiedRoomNights)}/${vi(pt.availableRooms)} phòng)`,
                `RevPAR: <b>${formatVnd(safeNum(pt.revpar))}</b>`,
                `Giá TB/đêm (ADR): <b>${formatVnd(safeNum(pt.adr))}</b>`,
                `Doanh thu phòng: <b>${formatCompactVnd(safeNum(pt.roomRevenue))}</b>`,
              ])
            : "";
        },
      },
      legend: {
        top: 0,
        left: "center",
        itemGap: 20,
        textStyle: { color: "#374151", fontSize: 12 },
      },
      grid: { left: 64, right: 62, top: 48, bottom: 60 },
      dataZoom: [
        { type: "inside", start: 0, end: 100 },
        {
          type: "slider",
          height: 20,
          bottom: 10,
          borderColor: "#e5e7eb",
          fillerColor: "rgba(28, 61, 49, 0.14)",
          handleStyle: { color: "#1c3d31" },
        },
      ],
      xAxis: { type: "category", data: s.map((d) => d.stayDate), axisLabel: AXIS },
      yAxis: [
        {
          type: "value",
          name: "RevPAR (VNĐ)",
          nameTextStyle: AXIS,
          splitLine: SPLIT,
          axisLabel: { ...AXIS, formatter: (v: number) => `${Math.round(safeNum(v) / 1000)}k` },
        },
        {
          type: "value",
          name: "Công suất (%)",
          min: 0,
          max: 100,
          nameTextStyle: AXIS,
          splitLine: { show: false },
          axisLabel: { ...AXIS, formatter: "{value}%" },
        },
      ],
      series: [
        {
          name: "RevPAR (VNĐ)",
          type: "bar",
          barMaxWidth: 14,
          itemStyle: { color: "#1c3d31" },
          data: s.map((d) => ({
            value: safeNum(d.revpar),
            itemStyle: {
              color: BAR_COLORS[d.seasonTag] ?? "#1c3d31",
              opacity: d.seasonTag === "WEEKDAY" ? 0.55 : 0.9,
              borderRadius: [3, 3, 0, 0],
            },
          })),
        },
        {
          name: "Công suất (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: 0.25,
          symbol: "none",
          data: s.map((d) => safeNum(d.occupancyRatePct)),
          lineStyle: { color: "#d4af37", width: 2.3 },
          itemStyle: { color: "#d4af37" },
        },
      ],
    };
  }, [occ]);

  const funnelOption = useMemo<EChartsCoreOption>(() => {
    const steps = funnel?.funnelSteps ?? [],
      palette = ["#1c3d31", "#285746", "#3b755f", "#b6922e", "#d4af37"];
    const funnelShort: Record<string, string> = {
      "1. Xem trang": "1. Xem trang",
      "2. Xem chi tiết Homestay": "2. Xem Homestay",
      "3. Chọn phòng & Ưu đãi": "3. Chọn phòng",
      "4. Bắt đầu đặt phòng": "4. Bắt đầu đặt",
      "5. Xác nhận đặt phòng": "5. Xác nhận đơn",
    };
    return {
      tooltip: {
        trigger: "item",
        ...TOOLTIP,
        formatter: (p: unknown) => {
          const idx = idxOf(p);
          const st = steps[idx];
          if (!st) return "";
          const dropOff =
            idx > 0 ? Math.max(0, Math.round((100 - safeNum(st.stepConversionPct)) * 100) / 100) : null;
          return tipHtml(st.label, [
            `Số phiên: <b>${vi(st.uniqueSessions)}</b>`,
            `Tỷ lệ từ bước đầu: <b>${pct(st.conversionFromTopPct)}</b>`,
            ...(idx > 0
              ? [
                  `Chuyển đổi từ bước trước: <b>${pct(st.stepConversionPct)}</b>`,
                  `Tỷ lệ rời bỏ (Drop-off): <b style="color:#fca5a5">${pct(dropOff)}</b>`,
                ]
              : []),
          ]);
        },
      },
      series: [
        {
          name: "Phễu chuyển đổi",
          type: "funnel",
          left: "3%",
          right: "3%",
          top: 10,
          bottom: 10,
          minSize: "52%",
          maxSize: "100%",
          sort: "none",
          gap: 4,
          label: {
            show: true,
            position: "inside",
            color: "#ffffff",
            fontSize: 11,
            lineHeight: 15,
            fontWeight: 600,
            textShadowColor: "rgba(0,0,0,0.28)",
            textShadowBlur: 2,
            formatter: (p: unknown) => {
              const st = steps[idxOf(p)];
              return st
                ? `${funnelShort[st.label] || st.label}\n${vi(st.uniqueSessions)} (${pct(st.conversionFromTopPct)})`
                : "";
            },
          },
          itemStyle: { borderColor: "#ffffff", borderWidth: 1.5 },
          data: steps.map((st, i) => ({
            name: st.label,
            value: Math.max(1, safeNum(st.conversionFromTopPct)),
            itemStyle: { color: palette[i % palette.length] },
          })),
        },
      ],
    };
  }, [funnel]);

  const trafficOption = useMemo<EChartsCoreOption>(() => {
    const rows = [...(funnel?.trafficBySource ?? [])].reverse(),
      lbl = (s: string) => UTM_LABELS[s] || s;
    return buildBarOption({
      horizontal: true,
      name: "Doanh số",
      barMaxWidth: 22,
      grid: { left: 126, right: 20, top: 12, bottom: 24 },
      categories: rows.map((s) => lbl(s.utmSource)),
      valAxisFmt: (v) => `${Math.round(safeNum(v) / 1e6)}tr`,
      catAxisStyle: { color: "#1c3d31", fontSize: 12, fontWeight: 600 },
      formatter: (i) => {
        const s = rows[i];
        if (!s) return "";
        const gmv = safeNum(s.attributedGmv);
        const purchases = safeNum(s.purchases);
        const aov = purchases > 0 ? Math.round(gmv / purchases) : 0;
        return tipHtml(lbl(s.utmSource), [
          `Số phiên: <b>${vi(s.uniqueSessions)}</b> · Lượt xem: <b>${vi(s.pageViews)}</b>`,
          `Đơn thành công: <b>${vi(purchases)}</b> (CR: <b>${pct(s.conversionRatePct)}</b>)`,
          `Doanh số (GMV): <b>${formatVnd(gmv)}</b>`,
          `Giá trị TB/đơn (AOV): <b>${formatVnd(aov)}</b>`,
        ]);
      },
      data: rows.map((s) => ({
        value: safeNum(s.attributedGmv),
        utmSource: s.utmSource,
        itemStyle: {
          color: pick(filter.utmSource === s.utmSource, !!filter.utmSource, "#1c3d31"),
          borderRadius: [0, 5, 5, 0],
        },
      })),
    });
  }, [funnel, filter.utmSource]);

  const securityOption = useMemo<EChartsCoreOption>(() => {
    const items = security?.byType ?? [],
      totalAlerts = items.reduce((sum, it) => sum + safeNum(it.alertCount), 0),
      colors = ["#b91c1c", "#d97706", "#7c3aed", "#0f766e", "#334155"],
      lbl = (t: string) => SECURITY_LABELS[t] || t;
    return buildBarOption({
      name: "Số cảnh báo",
      barMaxWidth: 34,
      grid: { left: 40, right: 16, top: 16, bottom: 52 },
      tooltip: { backgroundColor: "#1f2937", borderColor: "#f59e0b" },
      categories: items.map((i) => lbl(i.eventType)),
      catAxisStyle: { color: "#374151", fontSize: 12, interval: 0, rotate: 12 },
      formatter: (i) => {
        const it = items[i];
        if (!it) return "";
        const riskText = RISK_LABEL[eventRisk(it.eventType)];
        return tipHtml(lbl(it.eventType), [
          `Số cảnh báo: <b>${vi(it.alertCount)}</b> / ${vi(totalAlerts)} tổng (<b>${pct(it.sharePct)}</b>)`,
          `Mức độ rủi ro: <b>${riskText}</b>`,
          `<span style="color:#d1d5db;font-size:11px">Bấm cột để lọc chéo nhật ký bên dưới</span>`,
        ]);
      },
      data: items.map((it, i) => ({
        value: safeNum(it.alertCount),
        eventType: it.eventType,
        itemStyle: {
          color: pick(
            filter.securityEventType === it.eventType,
            !!filter.securityEventType,
            colors[i % colors.length],
          ),
          borderRadius: [5, 5, 0, 0],
        },
      })),
    });
  }, [security, filter.securityEventType]);

  const securityDailyOption = useMemo<EChartsCoreOption>(() => {
    const alertByDate = new Map<string, number>();
    for (const pt of security?.dailySeries ?? []) {
      alertByDate.set(pt.logDate, (alertByDate.get(pt.logDate) ?? 0) + safeNum(pt.alertCount));
    }
    const payByDate = new Map<
      string,
      { failedPayments: number; totalPayments: number; errorRatePct: number }
    >();
    for (const pt of security?.paymentErrorDaily ?? []) {
      payByDate.set(pt.metricDate, {
        failedPayments: safeNum(pt.failedPayments),
        totalPayments: safeNum(pt.totalPayments),
        errorRatePct: safeNum(pt.errorRatePct),
      });
    }
    const dates = Array.from(new Set([...alertByDate.keys(), ...payByDate.keys()])).sort();
    return {
      tooltip: {
        trigger: "axis",
        ...TOOLTIP,
        formatter: (p: unknown) => {
          const d = dates[idxOf(p)];
          if (!d) return "";
          const alerts = alertByDate.get(d) ?? 0;
          const pay = payByDate.get(d);
          const errPct = safeNum(pay?.errorRatePct);
          const riskLevel: RiskLevel =
            errPct >= 15 || alerts >= 5
              ? "CRITICAL"
              : errPct >= 5 || alerts >= 1
                ? "WARNING"
                : "NORMAL";
          return tipHtml(`Ngày ${d}`, [
            `Cảnh báo bảo mật: <b>${vi(alerts)}</b> sự kiện`,
            `Tỷ lệ lỗi thanh toán: <b>${pct(errPct)}</b> (${vi(pay?.failedPayments ?? 0)}/${vi(pay?.totalPayments ?? 0)} GD)`,
            `Đánh giá rủi ro ngày: <b>${RISK_LABEL[riskLevel]}</b>`,
          ]);
        },
      },
      legend: { bottom: 0, textStyle: { fontSize: 11 } },
      grid: { left: 36, right: 40, top: 18, bottom: 32 },
      xAxis: {
        type: "category",
        data: dates.map((d) => d.slice(5)),
        axisLabel: { fontSize: 10 },
      },
      yAxis: [
        { type: "value", name: "Cảnh báo", minInterval: 1, axisLabel: { fontSize: 10 } },
        {
          type: "value",
          name: "Lỗi TT (%)",
          max: 100,
          axisLabel: { fontSize: 10, formatter: "{value}%" },
        },
      ],
      series: [
        {
          name: "Cảnh báo bảo mật",
          type: "bar",
          data: dates.map((d) => alertByDate.get(d) ?? 0),
          itemStyle: { color: "#be123c", borderRadius: [4, 4, 0, 0] },
        },
        {
          name: "Tỷ lệ lỗi thanh toán (%)",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          data: dates.map((d) => payByDate.get(d)?.errorRatePct ?? 0),
          itemStyle: { color: "#d4af37" },
          lineStyle: { width: 2 },
        },
      ],
    };
  }, [security]);

  const riskBadge = (level: RiskLevel) => {
    const cls =
      level === "CRITICAL"
        ? "bg-rose-100 text-rose-800 border-rose-200"
        : level === "WARNING"
          ? "bg-amber-100 text-amber-900 border-amber-200"
          : "bg-emerald-100 text-emerald-800 border-emerald-200";
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${cls}`}
      >
        {RISK_LABEL[level]}
      </span>
    );
  };

  const e = o?.escrow;
  const escrowSegments = useMemo(() => {
    const totalCollected = safeNum(e?.totalCollected);
    if (!e || totalCollected <= 0) return [];
    return [
      { label: "Trả Chủ nhà (85%)", value: safeNum(e.host85Total), color: "#1c3d31" },
      { label: "Doanh thu ròng Sàn", value: safeNum(e.platformNetRevenue), color: "#d4af37" },
      { label: "Đối tác Trải nghiệm", value: safeNum(e.partnerCostTotal), color: "#2563eb" },
      { label: "Hoàn tiền hủy đơn", value: safeNum(e.totalRefunded), color: "#dc2626" },
    ].map((s) => ({
      ...s,
      pct: Math.max(0, Math.round((s.value / totalCollected) * 1000) / 10),
    }));
  }, [e]);

  const occEmpty = Boolean(
    occ &&
      (occ.dailySeries.length === 0 ||
        occ.dailySeries.every(
          (d) => safeNum(d.occupiedRoomNights) === 0 && safeNum(d.roomRevenue) === 0,
        )),
  );
  const funnelEmpty = Boolean(
    funnel &&
      (funnel.funnelSteps.length === 0 ||
        funnel.funnelSteps.every((st) => safeNum(st.uniqueSessions) === 0)),
  );
  const secDailyEmpty = Boolean(
    security &&
      (security.dailySeries?.length ?? 0) === 0 &&
      (security.paymentErrorDaily?.length ?? 0) === 0,
  );

  const kpis = [
    {
      label: "Công suất phòng",
      icon: Activity,
      color: "text-[#1c3d31]",
      value: o && pct(o.occupancyRatePct),
      sub: o && `${vi(o.occupiedRoomNights)} / ${vi(o.totalAvailableRoomNights)} đêm`,
    },
    {
      label: "Doanh thu / phòng (RevPAR)",
      icon: TrendingUp,
      color: "text-[#d4af37]",
      value: o && formatCompactVnd(safeNum(o.revpar)),
      sub: o && `Giá TB: ${formatCompactVnd(safeNum(o.adr))}/đêm`,
    },
    {
      label: "Tổng doanh số (GMV)",
      icon: Wallet,
      color: "text-[#1c3d31]",
      value: o && formatCompactVnd(safeNum(o.gmv)),
      sub: o && `${vi(o.completedBookings)} đơn hoàn tất · Hủy ${pct(o.cancellationRatePct)}`,
    },
    {
      label: "Doanh thu ròng Sàn",
      icon: CheckCircle2,
      color: "text-emerald-700",
      good: true,
      value: o && formatCompactVnd(safeNum(o.escrow.platformNetRevenue)),
      sub: o && `Trả Chủ nhà: ${formatCompactVnd(safeNum(o.escrow.host85Total))}`,
    },
    {
      label: filter.zoneCode ? "Tỷ lệ chuyển đổi (Toàn sàn)" : "Tỷ lệ chuyển đổi",
      icon: ShieldAlert,
      color: "text-amber-600",
      value: o && pct(o.funnelConversionRatePct),
      sub:
        o &&
        (filter.zoneCode
          ? `Phễu toàn sàn · ${vi(o.totalSecurityAlerts)} cảnh báo`
          : `${vi(o.totalSecurityAlerts)} cảnh báo vận hành`),
    },
  ];
  const sources = funnel?.trafficBySource ?? [],
    campaigns = funnel?.trafficByCampaign ?? [];
  const utmGroups: { title: string; head: string; gmv: boolean; empty: string; rows: UtmRow[] }[] =
    [
      {
        title: "Theo nguồn (utm_source)",
        head: "Nguồn",
        gmv: true,
        empty: "Chưa có dữ liệu nguồn UTM.",
        rows: sources.map((s) => ({
          ...s,
          key: s.utmSource,
          name: UTM_LABELS[s.utmSource] || s.utmSource,
        })),
      },
      {
        title: "Theo chiến dịch (utm_campaign)",
        head: "Chiến dịch",
        gmv: false,
        empty: "Chưa có dữ liệu chiến dịch UTM.",
        rows: campaigns.map((c) => ({
          ...c,
          key: c.utmCampaign,
          name: c.utmCampaign || "(không có)",
        })),
      },
    ];
  const pillCls = (on: boolean) =>
    `rounded-xl border transition-colors cursor-pointer tabular-nums ${on ? "bg-[#1c3d31] text-white border-[#1c3d31]" : "bg-[#faf8f5] text-[#1c3d31] border-black/10 hover:border-[#1c3d31]/50"}`;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-black/10 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[#1c3d31] shrink-0 mr-1" />
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => patch({ fromDate: p.from, toDate: p.to })}
                className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${filter.fromDate === p.from && filter.toDate === p.to ? "bg-[#1c3d31] text-[#f0d870]" : "bg-[#f4efeb] text-[#1c3d31] hover:bg-[#e8dfd6]"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasCrossFilter && (
              <button
                type="button"
                onClick={() => setFilter(defaultFilter)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#1c3d31] text-[#f0d870] hover:bg-[#122a21] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Đặt lại bộ lọc
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setError(null);
                setReloadTick((t) => t + 1);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border border-black/15 hover:bg-[#f4efeb] text-[#1c3d31] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Làm mới
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-black/5">
          <input
            type="date"
            value={filter.fromDate}
            onChange={(ev) => {
              const val = ev.target.value;
              if (!val) return;
              patch(val > filter.toDate ? { fromDate: val, toDate: val } : { fromDate: val });
            }}
            className={`${INPUT} tabular-nums`}
            aria-label="Từ ngày"
          />
          <input
            type="date"
            value={filter.toDate}
            onChange={(ev) => {
              const val = ev.target.value;
              if (!val) return;
              patch(val < filter.fromDate ? { fromDate: val, toDate: val } : { toDate: val });
            }}
            className={`${INPUT} tabular-nums`}
            aria-label="Đến ngày"
          />
          <select
            value={filter.zoneCode ?? ""}
            onChange={(ev) => patch({ zoneCode: ev.target.value || null })}
            className={INPUT}
            aria-label="Lọc theo phân khu"
          >
            <option value="">Tất cả 4 phân khu</option>
            {Object.entries(ZONE_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
          <select
            value={filter.utmSource ?? ""}
            onChange={(ev) => patch({ utmSource: ev.target.value || null })}
            className={INPUT}
            aria-label="Lọc theo kênh marketing"
          >
            <option value="">Tất cả kênh marketing</option>
            {utmOptions.map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
          <select
            value={filter.deviceType ?? ""}
            onChange={(ev) => patch({ deviceType: ev.target.value || null })}
            className={INPUT}
            aria-label="Lọc theo thiết bị"
          >
            <option value="">Tất cả thiết bị</option>
            {Object.entries(DEVICE_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
        </div>
        {hasCrossFilter && (
          <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
            <span className="text-[#6b7280] font-medium">Đang lọc:</span>
            {customDateActive && (
              <button
                type="button"
                onClick={() =>
                  patch({ fromDate: defaultFilter.fromDate, toDate: defaultFilter.toDate })
                }
                className="px-2.5 py-1 rounded-full font-semibold cursor-pointer bg-violet-100 text-violet-900"
              >
                {activeHolidayKey
                  ? SEASON_HOLIDAY_RANGES[activeHolidayKey].label
                  : `${filter.fromDate} → ${filter.toDate}`}{" "}
                ×
              </button>
            )}
            {activeChips.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => patch({ [k]: null })}
                className={`px-2.5 py-1 rounded-full font-semibold cursor-pointer ${CHIPS[k][0]}`}
              >
                {(CHIPS[k][1] as Record<string, string>)[filter[k]!] || filter[k]} ×
              </button>
            ))}
            <button
              type="button"
              onClick={() => setFilter(defaultFilter)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold cursor-pointer bg-[#f4efeb] text-[#1c3d31] hover:bg-[#1c3d31] hover:text-[#f0d870] transition-colors"
            >
              <RotateCcw className="w-3 h-3" /> Xóa bộ lọc
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpis.map(({ label, icon: Icon, color, value, sub, good }) => (
          <div key={label} className="bg-white rounded-2xl p-4 border border-black/10">
            <div className="flex items-center justify-between text-xs font-medium text-[#6b7280]">
              <span>{label}</span>
              <Icon className={`w-4 h-4 ${color}`} />
            </div>
            <div
              className={`mt-1.5 text-2xl font-bold tabular-nums ${good ? "text-emerald-800" : "text-[#1c3d31]"}`}
            >
              {value ?? "—"}
            </div>
            <div
              className={`mt-1 text-xs tabular-nums ${good ? "text-emerald-700 font-medium" : "text-[#6b7280]"}`}
            >
              {sub ?? "Đang tải..."}
            </div>
          </div>
        ))}
      </div>

      <div className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#1c3d31]">
            Công suất phòng &amp; RevPAR theo mùa vụ
          </h2>
          <div className="flex flex-wrap gap-3 text-xs">
            {[
              ["Vía Bà", "#d4af37"],
              ["Tết", "#e11d48"],
              ["Lễ 30/04", "#7c3aed"],
              ["Cuối tuần / Ngày thường", "#1c3d31"],
            ].map(([lbl, color]) => (
              <span key={lbl} className="inline-flex items-center gap-1.5 text-[#4b5563]">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: color }} />
                {lbl}
              </span>
            ))}
          </div>
        </div>
        {occEmpty ? (
          <div className="h-[320px] rounded-xl bg-[#faf8f5] border border-dashed border-black/10 flex flex-col items-center justify-center gap-1.5 p-6 text-center text-xs text-[#6b7280]">
            <Activity className="w-6 h-6 text-[#9ca3af]" />
            <span className="font-semibold text-[#374151]">
              Chưa có đêm phòng nào phát sinh doanh thu
            </span>
            <span>Thử mở rộng khoảng ngày hoặc chọn phân khu khác để xem xu hướng mùa vụ.</span>
          </div>
        ) : (
          <EChartBox option={occOption} height={320} />
        )}
        {occ && occ.seasonBreakdown.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-black/5">
            {occ.seasonBreakdown.map((s) => {
              const range = SEASON_HOLIDAY_RANGES[s.seasonTag];
              const isSelected = Boolean(range && activeHolidayKey === s.seasonTag);
              const content = (
                <>
                  <div className="flex items-center justify-between gap-1">
                    <div
                      className="text-xs font-bold truncate"
                      style={{ color: SEASON_COLORS[s.seasonTag] || "#1c3d31" }}
                    >
                      {s.seasonLabel}
                    </div>
                    {range && (
                      <span
                        className={`text-[10px] font-semibold shrink-0 ${isSelected ? "text-[#1c3d31]" : "text-[#6b7280]"}`}
                      >
                        {isSelected ? "Đang lọc ✓" : "Lọc"}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-1">
                    <span className="text-base font-bold text-[#1c3d31]">
                      {pct(s.avgOccupancyRatePct)}
                    </span>
                    <span className="text-xs font-semibold text-amber-800">
                      {formatCompactVnd(safeNum(s.avgRevpar))}
                    </span>
                  </div>
                  <div className="text-xs text-[#6b7280] mt-0.5">
                    {vi(s.occupiedRoomNights)} đêm phòng
                  </div>
                </>
              );
              return range ? (
                <button
                  key={s.seasonTag}
                  type="button"
                  onClick={() =>
                    patch(
                      isSelected
                        ? { fromDate: defaultFilter.fromDate, toDate: defaultFilter.toDate }
                        : { fromDate: range.from, toDate: range.to },
                    )
                  }
                  className={`p-3 rounded-xl border text-left tabular-nums transition-colors cursor-pointer ${isSelected ? "bg-[#1c3d31]/5 border-[#1c3d31] ring-2 ring-[#d4af37]/60" : "bg-[#faf8f5] border-black/5 hover:border-[#1c3d31]/40"}`}
                >
                  {content}
                </button>
              ) : (
                <div
                  key={s.seasonTag}
                  className="p-3 rounded-xl bg-[#faf8f5] border border-black/5 tabular-nums"
                >
                  {content}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`lg:col-span-7 ${CARD}`}>
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#1c3d31]" />
            <h2 className="text-base font-bold text-[#1c3d31]">
              Hiệu suất theo 4 phân khu An Giang
            </h2>
          </div>
          <ZoneGeoMap
            zones={zones ?? []}
            selectedZone={filter.zoneCode}
            onSelectZone={(z) => toggle("zoneCode", z)}
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(zones ?? []).map((z) => {
              const on = filter.zoneCode === z.zoneCode;
              return (
                <button
                  key={z.zoneCode}
                  type="button"
                  onClick={() => toggle("zoneCode", z.zoneCode)}
                  className={`text-left p-3 ${pillCls(on)}`}
                >
                  <div className="text-xs font-bold truncate">{z.zoneName}</div>
                  <div className={`text-xs mt-0.5 ${on ? "text-[#f0d870]" : "text-[#6b7280]"}`}>
                    {formatCompactVnd(safeNum(z.gmv))} · {pct(z.occupancyRatePct)}
                  </div>
                </button>
              );
            })}
          </div>
          {filter.zoneCode && (
            <div className="pt-3 border-t border-black/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1c3d31]">
                  <Building2 className="w-4 h-4 text-[#d4af37]" /> Chi tiết Homestay —{" "}
                  {ZONE_LABELS[filter.zoneCode] || filter.zoneCode}
                </div>
                {drillLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1c3d31]" />}
              </div>
              <DataTable
                dense
                className="overflow-x-auto"
                rows={drill}
                rowKey={(h) => h.homestayId}
                empty="Chưa có dữ liệu Homestay trong phân khu này."
                columns={[
                  {
                    head: "Homestay",
                    cell: (h) =>
                      h.slug ? (
                        <Link
                          href={`/homestays/${h.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-[#1c3d31] hover:text-[#d4af37] hover:underline"
                        >
                          {h.homestayName}
                        </Link>
                      ) : (
                        <span className="font-medium text-[#1c3d31]">{h.homestayName}</span>
                      ),
                  },
                  { head: "Phòng", right: true, cell: (h) => h.totalRooms },
                  { head: "Đơn hoàn tất", right: true, cell: (h) => h.completedBookings },
                  {
                    head: "Doanh số",
                    right: true,
                    cell: (h) => <b>{formatCompactVnd(safeNum(h.gmv))}</b>,
                  },
                  {
                    head: "Đánh giá",
                    right: true,
                    cell: (h) => (
                      <span className="text-amber-700 font-semibold">
                        {h.reviewCount > 0 ? `★ ${safeNum(h.avgRating).toFixed(1)}` : "Chưa ĐG"}
                      </span>
                    ),
                  },
                ]}
              />
            </div>
          )}
        </div>

        <div className={`lg:col-span-5 ${CARD}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-[#d4af37]" />
              <h2 className="text-base font-bold text-[#1c3d31]">Phễu chuyển đổi đặt phòng</h2>
            </div>
            {filter.zoneCode && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                Phạm vi: Toàn sàn
              </span>
            )}
          </div>
          {filter.zoneCode && (
            <div className="rounded-xl bg-amber-50/80 border border-amber-200/80 px-3 py-2 text-[11px] leading-relaxed text-amber-950">
              Đang lọc phân khu{" "}
              <b>{ZONE_LABELS[filter.zoneCode] || filter.zoneCode}</b>: Phễu hành vi vẫn hiển thị dữ
              liệu <b>toàn sàn</b> để đảm bảo mẫu số phiên xem trang đồng nhất với các bước sau.
            </div>
          )}
          {funnelEmpty ? (
            <div className="h-[310px] rounded-xl bg-[#faf8f5] border border-dashed border-black/10 flex flex-col items-center justify-center gap-1.5 p-6 text-center text-xs text-[#6b7280]">
              <Filter className="w-6 h-6 text-[#9ca3af]" />
              <span className="font-semibold text-[#374151]">
                Chưa có phiên truy cập trong bộ lọc này
              </span>
              <span>Thử chọn khoảng ngày khác hoặc xóa bộ lọc kênh/thiết bị.</span>
            </div>
          ) : (
            <EChartBox option={funnelOption} height={310} />
          )}
          {funnel && funnel.deviceBreakdown.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3 border-t border-black/5">
              {funnel.deviceBreakdown.map((dev) => {
                const on = filter.deviceType === dev.deviceType;
                return (
                  <button
                    key={dev.deviceType}
                    type="button"
                    onClick={() => toggle("deviceType", dev.deviceType)}
                    className={`p-2.5 text-center ${pillCls(on)}`}
                  >
                    <div className="text-xs font-bold">
                      {DEVICE_LABELS[dev.deviceType] || dev.deviceType}
                    </div>
                    <div
                      className={`text-xs font-semibold mt-0.5 ${on ? "text-[#f0d870]" : "text-[#374151]"}`}
                    >
                      {vi(dev.uniqueSessions)} phiên
                    </div>
                    <div className={`text-xs ${on ? "text-emerald-200" : "text-[#6b7280]"}`}>
                      {dev.purchases} đơn
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`lg:col-span-6 ${CARD}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#1c3d31]">
              Nguồn khách hàng (UTM) &amp; Cơ cấu dòng tiền
            </h2>
            {filter.zoneCode && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#faf8f5] text-[#4b5563] border border-black/10">
                UTM: Toàn sàn · Escrow: Theo phân khu
              </span>
            )}
          </div>
          {funnel && sources.length === 0 ? (
            <div className="h-[250px] rounded-xl bg-[#faf8f5] border border-dashed border-black/10 flex items-center justify-center p-6 text-center text-xs text-[#6b7280]">
              Chưa phát sinh dữ liệu nguồn khách hàng trong khoảng thời gian đã chọn.
            </div>
          ) : (
            <EChartBox
              option={trafficOption}
              height={250}
              onChartClick={(p) => {
                const d = p.data as { utmSource?: string } | undefined;
                if (d?.utmSource) toggle("utmSource", d.utmSource);
              }}
            />
          )}
          {funnel && (
            <div className="pt-3 border-t border-black/5 space-y-3" data-testid="utm-breakdown">
              {utmGroups.map((g) => (
                <div key={g.title}>
                  <div className="text-xs font-bold text-[#1c3d31] mb-1.5">{g.title}</div>
                  <DataTable
                    dense
                    className="max-h-[170px] overflow-auto border border-black/10 rounded-xl"
                    rows={g.rows}
                    rowKey={(r) => r.key}
                    empty={g.empty}
                    onRowClick={g.gmv ? (r) => toggle("utmSource", r.key) : undefined}
                    rowClass={(r) =>
                      g.gmv
                        ? `cursor-pointer ${filter.utmSource === r.key ? "bg-[#d4af37]/15" : ""}`
                        : ""
                    }
                    columns={[
                      {
                        head: g.head,
                        cell: (r) => <span className="font-medium text-[#1c3d31]">{r.name}</span>,
                      },
                      { head: "Phiên", right: true, cell: (r) => vi(r.uniqueSessions) },
                      { head: "Lượt xem", right: true, cell: (r) => vi(r.pageViews) },
                      { head: "Đơn", right: true, cell: (r) => vi(r.purchases) },
                      { head: "Chuyển đổi", right: true, cell: (r) => pct(r.conversionRatePct) },
                      ...(g.gmv
                        ? [
                            {
                              head: "Doanh số",
                              right: true,
                              cell: (r: UtmRow) => (
                                <b>{formatCompactVnd(safeNum(r.attributedGmv))}</b>
                              ),
                            },
                          ]
                        : []),
                    ]}
                  />
                </div>
              ))}
            </div>
          )}
          {o && e && (
            escrowSegments.length > 0 ? (
              <div className="pt-3 border-t border-black/5 space-y-2.5 tabular-nums">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#1c3d31]">
                    Tổng thu: {formatCompactVnd(safeNum(e.totalCollected))}
                  </span>
                  <span className="text-xs font-semibold text-emerald-700">
                    Ưu đãi Voucher: -{formatCompactVnd(safeNum(e.voucherCostTotal))}
                  </span>
                </div>
                <div className="h-3.5 w-full rounded-full overflow-hidden flex bg-[#f4efeb]">
                  {escrowSegments.map((s) => (
                    <div
                      key={s.label}
                      style={{ width: `${s.pct}%`, backgroundColor: s.color }}
                      title={`${s.label}: ${formatCompactVnd(s.value)} (${pct(s.pct)})`}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {escrowSegments.map((s) => (
                    <div key={s.label} className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: s.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-[#6b7280] truncate">{s.label}</div>
                        <div className="font-bold text-[#1c3d31]">
                          {formatCompactVnd(s.value)} ({pct(s.pct)})
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="pt-3 border-t border-black/5 text-xs text-[#6b7280] text-center">
                Chưa phát sinh dòng tiền Escrow trong kỳ lọc này.
              </div>
            )
          )}
        </div>

        <div className={`lg:col-span-6 ${CARD}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#1c3d31]">Giám sát an toàn hệ thống</h2>
            <div className="flex items-center gap-1.5 text-xs">
              {(
                [
                  ["type", "Theo loại"],
                  ["daily", "Xu hướng ngày"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSecChartTab(k)}
                  className={`px-2.5 py-1 rounded-full font-semibold cursor-pointer transition-colors ${
                    secChartTab === k
                      ? "bg-[#1c3d31] text-[#f0d870]"
                      : "bg-[#f4efeb] text-[#374151] hover:bg-[#e7dfd7]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {security?.riskSummary && security.riskSummary.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {security.riskSummary.map((r) => (
                <div
                  key={r.key}
                  className="p-2.5 rounded-xl bg-[#faf8f5] border border-black/5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-[#6b7280] truncate">
                      {r.label}
                    </span>
                    {riskBadge(r.riskLevel)}
                  </div>
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="text-base font-bold text-[#1c3d31] tabular-nums">
                      {r.value}
                    </span>
                    <span className="text-[10px] text-[#6b7280] truncate">{r.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {secChartTab === "daily" ? (
            secDailyEmpty ? (
              <div className="h-[210px] rounded-xl bg-emerald-50/50 border border-dashed border-emerald-200 flex items-center justify-center p-6 text-center text-xs text-emerald-800 font-medium">
                Chưa phát sinh cảnh báo bảo mật hoặc giao dịch lỗi trong kỳ lọc này.
              </div>
            ) : (
              <EChartBox option={securityDailyOption} height={210} />
            )
          ) : security && security.byType.length === 0 ? (
            <div className="h-[210px] rounded-xl bg-emerald-50/50 border border-dashed border-emerald-200 flex items-center justify-center p-6 text-center text-xs text-emerald-800 font-medium">
              Không có cảnh báo bất thường.
            </div>
          ) : (
            <EChartBox
              option={securityOption}
              height={210}
              onChartClick={(p) => {
                const d = p.data as { eventType?: string } | undefined;
                if (d?.eventType) toggle("securityEventType", d.eventType);
              }}
            />
          )}

          <div className="pt-2 border-t border-black/5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap gap-1">
                {(() => {
                  const accListLen = security?.suspiciousAccounts?.length ?? 0;
                  const accTotal = Number(
                    security?.riskSummary?.find((r) => r.key === "ABNORMAL_CANCELLATION")?.value ??
                      accListLen,
                  );
                  const sessListLen = security?.suspiciousSessions?.length ?? 0;
                  const sessTotal = Number(
                    security?.riskSummary?.find((r) => r.key === "CLICK_SPAM")?.value ??
                      sessListLen,
                  );
                  const tabs = [
                    ["logs", `Nhật ký (${security?.recentLogs.length ?? 0})`],
                    [
                      "accounts",
                      accTotal > accListLen
                        ? `Hủy nhiều (Top ${accListLen}/${accTotal})`
                        : `Hủy nhiều (${accListLen})`,
                    ],
                    [
                      "sessions",
                      sessTotal > sessListLen
                        ? `Click ảo (Top ${sessListLen}/${sessTotal})`
                        : `Click ảo (${sessListLen})`,
                    ],
                  ] as const;
                  return tabs.map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setSecTableTab(k)}
                      className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
                        secTableTab === k
                          ? "bg-[#1c3d31] text-white"
                          : "bg-[#f4efeb] text-[#374151] hover:text-[#1c3d31]"
                      }`}
                    >
                      {label}
                    </button>
                  ));
                })()}
              </div>
              {secTableTab === "logs" && filter.securityEventType && (
                <button
                  type="button"
                  onClick={() => patch({ securityEventType: null })}
                  className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                >
                  Hiện tất cả
                </button>
              )}
            </div>

            {secTableTab === "logs" ? (
              <DataTable
                dense
                className="max-h-[175px] overflow-auto border border-black/10 rounded-xl"
                rows={security?.recentLogs ?? []}
                empty="Chưa có bản ghi cảnh báo nào."
                columns={[
                  {
                    head: "Sự kiện",
                    cell: (l) => (
                      <span className="font-semibold text-rose-800 whitespace-nowrap">
                        {SECURITY_LABELS[l.eventType] || l.eventType}
                      </span>
                    ),
                  },
                  {
                    head: "Mức rủi ro",
                    cell: (l) => riskBadge(eventRisk(l.eventType)),
                  },
                  {
                    head: "Địa chỉ IP",
                    cell: (l) => (
                      <span className="font-mono text-[#374151] whitespace-nowrap">
                        {l.ipAddress}
                      </span>
                    ),
                  },
                  {
                    head: "Tài nguyên",
                    cell: (l) => (
                      <span
                        className="block text-[#4b5563] max-w-[140px] truncate"
                        title={`${l.targetResource} — ${l.detail}`}
                      >
                        {l.targetResource}
                      </span>
                    ),
                  },
                  {
                    head: "Thời gian",
                    cell: (l) => (
                      <span className="text-[#6b7280] whitespace-nowrap">
                        {l.createdAt ? l.createdAt.replace("T", " ").slice(0, 16) : "—"}
                      </span>
                    ),
                  },
                ]}
              />
            ) : secTableTab === "accounts" ? (
              <DataTable
                dense
                className="max-h-[175px] overflow-auto border border-black/10 rounded-xl"
                rows={security?.suspiciousAccounts ?? []}
                empty="Chưa phát hiện tài khoản hủy đơn bất thường."
                columns={[
                  {
                    head: "Khách hàng",
                    cell: (a) => <span className="font-semibold">{a.fullName}</span>,
                  },
                  { head: "Email", cell: (a) => <span className="text-[#6b7280]">{a.email}</span> },
                  {
                    head: "Đơn hủy",
                    right: true,
                    cell: (a) => <strong className="text-rose-700">{a.cancelledCount}</strong>,
                  },
                  { head: "Mức rủi ro", cell: (a) => riskBadge(a.riskLevel) },
                ]}
              />
            ) : (
              <DataTable
                dense
                className="max-h-[175px] overflow-auto border border-black/10 rounded-xl"
                rows={security?.suspiciousSessions ?? []}
                empty="Chưa phát hiện phiên nghi vấn click ảo."
                columns={[
                  { head: "Phiên", cell: (s) => <span className="font-mono">{s.sessionId}</span> },
                  { head: "Nguồn", cell: (s) => s.utmSource },
                  {
                    head: "Sự kiện",
                    right: true,
                    cell: (s) => <strong className="text-amber-800">{s.eventCount}</strong>,
                  },
                  { head: "Mức rủi ro", cell: (s) => riskBadge(s.riskLevel) },
                ]}
              />
            )}
          </div>
        </div>
      </div>

      <div className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#1c3d31]">Hiệu quả Đối tác Affiliate</h2>
          <span className="text-xs text-[#6b7280]">{affiliates?.length ?? 0} đối tác</span>
        </div>
        <DataTable
          dense
          className="overflow-x-auto border border-black/10 rounded-xl"
          rows={affiliates ?? []}
          empty="Chưa có dữ liệu Affiliate."
          columns={[
            {
              head: "Mã Affiliate",
              cell: (a) => <span className="font-mono font-bold text-[#1c3d31]">{a.code}</span>,
            },
            { head: "Kênh", cell: (a) => a.channel },
            {
              head: "Lượt click",
              right: true,
              cell: (a) => vi(a.clickCount),
            },
            { head: "Đơn chuyển đổi", right: true, cell: (a) => vi(a.completedBookings) },
            { head: "CR (%)", right: true, cell: (a) => pct(a.conversionRatePct) },
            {
              head: "GMV",
              right: true,
              cell: (a) => (
                <strong className="text-[#1c3d31]">{formatCompactVnd(safeNum(a.totalGmv))}</strong>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
}
