"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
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
import { formatVnd, toIsoDate } from "@/lib/format";
import {
  analyticsApi,
  formatCompactVnd,
  SECURITY_LABELS,
  UTM_LABELS,
  ZONE_LABELS,
  type AnalyticsFilter,
  type FunnelTrafficResponse,
  type HomestayDrilldownItem,
  type OccupancyRevparResponse,
  type OverviewResponse,
  type SecurityMonitorResponse,
  type ZoneSummaryItem,
} from "./analytics-api";
import { EChartBox } from "./EChartBox";
import { ZoneGeoMap } from "./ZoneGeoMap";

function buildDatePresets(now: Date) {
  const year = now.getFullYear();
  const monthStart = toIsoDate(new Date(year, now.getMonth(), 1));
  const monthEnd = toIsoDate(new Date(year, now.getMonth() + 1, 0));
  return [
    { label: "6 tháng đầu năm", from: "2026-01-01", to: "2026-06-30" },
    { label: "Quý 1", from: "2026-01-01", to: "2026-03-31" },
    { label: "Quý 2 (Mùa Vía Bà)", from: "2026-04-01", to: "2026-06-30" },
    { label: "Cả năm 2026", from: "2026-01-01", to: "2026-12-31" },
    { label: "Tháng hiện tại", from: monthStart, to: monthEnd },
  ];
}

const SEASON_COLORS: Record<string, string> = {
  VIA_BA: "#b45309",
  TET: "#be123c",
  HOLIDAY_30_4: "#7c3aed",
  WEEKEND: "#1c3d31",
  WEEKDAY: "#64748b",
};

const DEVICE_LABELS: Record<string, string> = {
  MOBILE: "Điện thoại",
  DESKTOP: "Máy tính",
  TABLET: "Máy tính bảng",
};

export function AnalyticsSlot() {
  const datePresets = useMemo(() => buildDatePresets(new Date()), []);
  const defaultFilter = useMemo<AnalyticsFilter>(
    () => ({
      fromDate: datePresets[0].from,
      toDate: datePresets[0].to,
      zoneCode: null,
      utmSource: null,
      deviceType: null,
      securityEventType: null,
    }),
    [datePresets]
  );
  const [filter, setFilter] = useState<AnalyticsFilter>(() => {
    const p = buildDatePresets(new Date())[0];
    return {
      fromDate: p.from,
      toDate: p.to,
      zoneCode: null,
      utmSource: null,
      deviceType: null,
      securityEventType: null,
    };
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [occRevpar, setOccRevpar] = useState<OccupancyRevparResponse | null>(null);
  const [zones, setZones] = useState<ZoneSummaryItem[]>([]);
  const [funnelTraffic, setFunnelTraffic] = useState<FunnelTrafficResponse | null>(null);
  const [security, setSecurity] = useState<SecurityMonitorResponse | null>(null);

  const [drilldownHomestays, setDrilldownHomestays] = useState<HomestayDrilldownItem[]>([]);
  const [drilldownLoading, setDrilldownLoading] = useState(false);

  const loadDashboard = useCallback(async (f: AnalyticsFilter) => {
    setLoading(true);
    setError(null);
    try {
      const [ov, or, zn, ft, sc] = await Promise.all([
        analyticsApi.overview(f),
        analyticsApi.occupancyRevpar(f),
        analyticsApi.zones(f),
        analyticsApi.funnelTraffic(f),
        analyticsApi.security(f),
      ]);
      setOverview(ov);
      setOccRevpar(or);
      setZones(zn);
      setFunnelTraffic(ft);
      setSecurity(sc);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Không tải được dữ liệu thống kê. Vui lòng thử làm mới lại."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(filter);
  }, [filter, loadDashboard]);

  useEffect(() => {
    if (!filter.zoneCode) {
      setDrilldownHomestays([]);
      return;
    }
    let active = true;
    setDrilldownLoading(true);
    analyticsApi
      .zoneHomestays(filter.zoneCode, filter)
      .then((rows) => {
        if (active) setDrilldownHomestays(rows);
      })
      .catch(() => {
        if (active) setDrilldownHomestays([]);
      })
      .finally(() => {
        if (active) setDrilldownLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter.zoneCode, filter.fromDate, filter.toDate]);

  const toggleZone = useCallback((zoneCode: string) => {
    setFilter((prev) => ({
      ...prev,
      zoneCode: prev.zoneCode === zoneCode ? null : zoneCode,
    }));
  }, []);

  const toggleUtm = useCallback((utmSource: string) => {
    setFilter((prev) => ({
      ...prev,
      utmSource: prev.utmSource === utmSource ? null : utmSource,
    }));
  }, []);

  const toggleSecurityType = useCallback((eventType: string) => {
    setFilter((prev) => ({
      ...prev,
      securityEventType: prev.securityEventType === eventType ? null : eventType,
    }));
  }, []);

  const hasActiveCrossFilter = Boolean(
    filter.zoneCode ||
      filter.utmSource ||
      filter.deviceType ||
      filter.securityEventType ||
      filter.fromDate !== defaultFilter.fromDate ||
      filter.toDate !== defaultFilter.toDate
  );

  // Biểu đồ 1: Occupancy Rate & RevPAR Time-Series
  const occRevparOption = useMemo<EChartsCoreOption>(() => {
    const series = occRevpar?.dailySeries ?? [];
    const dates = series.map((d) => d.stayDate);
    const revparData = series.map((d) => ({
      value: Number(d.revpar),
      itemStyle: {
        color:
          d.seasonTag === "VIA_BA"
            ? "#d4af37"
            : d.seasonTag === "TET"
            ? "#e11d48"
            : d.seasonTag === "HOLIDAY_30_4"
            ? "#7c3aed"
            : "#1c3d31",
        opacity: d.seasonTag === "WEEKDAY" ? 0.55 : 0.9,
        borderRadius: [3, 3, 0, 0],
      },
      meta: d,
    }));
    const occData = series.map((d) => d.occupancyRatePct);

    return {
      tooltip: {
        trigger: "axis",
        backgroundColor: "#1c3d31",
        borderColor: "#d4af37",
        textStyle: { color: "#ffffff", fontSize: 12 },
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [];
          if (arr.length === 0) return "";
          const idx = (arr[0] as { dataIndex?: number }).dataIndex ?? 0;
          const pt = series[idx];
          if (!pt) return "";
          return `
            <div style="min-width:190px;line-height:1.5">
              <div style="font-weight:700;color:#f0d870;margin-bottom:4px">${pt.stayDate}</div>
              <div>Công suất phòng: <b>${pt.occupancyRatePct}%</b> (${pt.occupiedRoomNights}/${pt.availableRooms} phòng)</div>
              <div>RevPAR: <b>${formatVnd(Number(pt.revpar))}</b></div>
              <div>Giá TB/đêm (ADR): <b>${formatVnd(Number(pt.adr))}</b></div>
              <div>Doanh thu phòng: <b>${formatCompactVnd(Number(pt.roomRevenue))}</b></div>
            </div>
          `;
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
      xAxis: {
        type: "category",
        data: dates,
        axisLabel: { color: "#6b7280", fontSize: 12 },
      },
      yAxis: [
        {
          type: "value",
          name: "RevPAR (VNĐ)",
          nameTextStyle: { color: "#6b7280", fontSize: 12 },
          axisLabel: {
            color: "#6b7280",
            fontSize: 12,
            formatter: (v: number) => `${Math.round(v / 1000)}k`,
          },
          splitLine: { lineStyle: { color: "#f3f4f6" } },
        },
        {
          type: "value",
          name: "Công suất (%)",
          min: 0,
          max: 100,
          nameTextStyle: { color: "#6b7280", fontSize: 12 },
          axisLabel: { color: "#6b7280", fontSize: 12, formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "RevPAR (VNĐ)",
          type: "bar",
          itemStyle: { color: "#1c3d31" },
          data: revparData,
          barMaxWidth: 14,
        },
        {
          name: "Công suất (%)",
          type: "line",
          yAxisIndex: 1,
          data: occData,
          smooth: 0.25,
          symbol: "none",
          lineStyle: { color: "#d4af37", width: 2.3 },
          itemStyle: { color: "#d4af37" },
        },
      ],
    };
  }, [occRevpar]);

  // Biểu đồ 3: Conversion Funnel 5 bước
  const funnelOption = useMemo<EChartsCoreOption>(() => {
    const steps = funnelTraffic?.funnelSteps ?? [];
    const palette = ["#1c3d31", "#285746", "#3b755f", "#b6922e", "#d4af37"];
    return {
      tooltip: {
        trigger: "item",
        backgroundColor: "#1c3d31",
        borderColor: "#d4af37",
        textStyle: { color: "#ffffff", fontSize: 12 },
        formatter: (params: unknown) => {
          const idx = (params as { dataIndex?: number }).dataIndex ?? 0;
          const st = steps[idx];
          if (!st) return "";
          return `
            <div style="min-width:190px;line-height:1.5">
              <div style="font-weight:700;color:#f0d870">${st.label}</div>
              <div>Số phiên: <b>${st.uniqueSessions.toLocaleString("vi-VN")}</b></div>
              <div>Tỷ lệ từ bước đầu: <b>${st.conversionFromTopPct}%</b></div>
              <div>Tỷ lệ qua bước kế: <b>${st.stepConversionPct}%</b></div>
            </div>
          `;
        },
      },
      series: [
        {
          name: "Phễu chuyển đổi",
          type: "funnel",
          left: "5%",
          right: "5%",
          top: 10,
          bottom: 10,
          minSize: "26%",
          maxSize: "100%",
          sort: "none",
          gap: 4,
          label: {
            show: true,
            position: "inside",
            color: "#ffffff",
            fontSize: 12,
            fontWeight: 600,
            formatter: (params: unknown) => {
              const idx = (params as { dataIndex?: number }).dataIndex ?? 0;
              const st = steps[idx];
              if (!st) return "";
              return `${st.label}: ${st.uniqueSessions.toLocaleString("vi-VN")} (${st.conversionFromTopPct}%)`;
            },
          },
          itemStyle: { borderColor: "#ffffff", borderWidth: 1.5 },
          data: steps.map((st, idx) => ({
            name: st.label,
            value: Math.max(1, st.conversionFromTopPct),
            itemStyle: { color: palette[idx % palette.length] },
          })),
        },
      ],
    };
  }, [funnelTraffic]);

  // Biểu đồ 4: Traffic Attribution
  const trafficOption = useMemo<EChartsCoreOption>(() => {
    const sources = funnelTraffic?.trafficBySource ?? [];
    const reversed = [...sources].reverse();
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#1c3d31",
        borderColor: "#d4af37",
        textStyle: { color: "#ffffff", fontSize: 12 },
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [];
          const idx = (arr[0] as { dataIndex?: number })?.dataIndex ?? 0;
          const s = reversed[idx];
          if (!s) return "";
          return `
            <div style="min-width:190px;line-height:1.5">
              <div style="font-weight:700;color:#f0d870">${UTM_LABELS[s.utmSource] || s.utmSource}</div>
              <div>Lượt xem trang: <b>${s.pageViews.toLocaleString("vi-VN")}</b></div>
              <div>Đơn thành công: <b>${s.purchases.toLocaleString("vi-VN")}</b> (${s.conversionRatePct}%)</div>
              <div>Doanh số: <b>${formatCompactVnd(Number(s.attributedGmv))}</b></div>
            </div>
          `;
        },
      },
      grid: { left: 126, right: 20, top: 12, bottom: 24 },
      xAxis: {
        type: "value",
        axisLabel: {
          color: "#6b7280",
          fontSize: 12,
          formatter: (v: number) => `${Math.round(v / 1_000_000)}tr`,
        },
        splitLine: { lineStyle: { color: "#f3f4f6" } },
      },
      yAxis: {
        type: "category",
        data: reversed.map((s) => UTM_LABELS[s.utmSource] || s.utmSource),
        axisLabel: { color: "#1c3d31", fontSize: 12, fontWeight: 600 },
      },
      series: [
        {
          name: "Doanh số",
          type: "bar",
          barMaxWidth: 22,
          data: reversed.map((s) => ({
            value: Number(s.attributedGmv),
            utmSource: s.utmSource,
            itemStyle: {
              color:
                filter.utmSource === s.utmSource
                  ? "#d4af37"
                  : filter.utmSource
                  ? "#cbd5e1"
                  : "#1c3d31",
              borderRadius: [0, 5, 5, 0],
            },
          })),
        },
      ],
    };
  }, [funnelTraffic, filter.utmSource]);

  // Biểu đồ 5: Security Monitor
  const securityOption = useMemo<EChartsCoreOption>(() => {
    const items = security?.byType ?? [];
    const colors = ["#b91c1c", "#d97706", "#7c3aed", "#0f766e", "#334155"];
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "#1f2937",
        borderColor: "#f59e0b",
        textStyle: { color: "#ffffff", fontSize: 12 },
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [];
          const idx = (arr[0] as { dataIndex?: number })?.dataIndex ?? 0;
          const it = items[idx];
          if (!it) return "";
          return `
            <div style="line-height:1.5">
              <div style="font-weight:700;color:#fbbf24">${SECURITY_LABELS[it.eventType] || it.eventType}</div>
              <div>Số cảnh báo: <b>${it.alertCount}</b> (${it.sharePct}%)</div>
            </div>
          `;
        },
      },
      grid: { left: 40, right: 16, top: 16, bottom: 52 },
      xAxis: {
        type: "category",
        data: items.map((i) => SECURITY_LABELS[i.eventType] || i.eventType),
        axisLabel: {
          color: "#374151",
          fontSize: 12,
          interval: 0,
          rotate: 12,
        },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#6b7280", fontSize: 12 },
        splitLine: { lineStyle: { color: "#f3f4f6" } },
      },
      series: [
        {
          name: "Số cảnh báo",
          type: "bar",
          barMaxWidth: 34,
          data: items.map((it, idx) => ({
            value: it.alertCount,
            eventType: it.eventType,
            itemStyle: {
              color:
                filter.securityEventType === it.eventType
                  ? "#d4af37"
                  : filter.securityEventType
                  ? "#cbd5e1"
                  : colors[idx % colors.length],
              borderRadius: [5, 5, 0, 0],
            },
          })),
        },
      ],
    };
  }, [security, filter.securityEventType]);

  const escrowSegments = useMemo(() => {
    const e = overview?.escrow;
    if (!e || Number(e.totalCollected) <= 0) return [];
    const total = Number(e.totalCollected);
    return [
      { label: "Trả Chủ nhà (85%)", value: Number(e.host85Total), color: "#1c3d31" },
      { label: "Doanh thu ròng Sàn", value: Number(e.platformNetRevenue), color: "#d4af37" },
      { label: "Đối tác Trải nghiệm", value: Number(e.partnerCostTotal), color: "#2563eb" },
      { label: "Hoàn tiền hủy đơn", value: Number(e.totalRefunded), color: "#dc2626" },
    ].map((seg) => ({
      ...seg,
      pct: Math.max(0, Math.round((seg.value / total) * 1000) / 10),
    }));
  }, [overview]);

  return (
    <div className="space-y-6">
      {/* Thanh bộ lọc thời gian & phân khu */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-black/10 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[#1c3d31] shrink-0 mr-1" />
            {datePresets.map((p) => {
              const active = filter.fromDate === p.from && filter.toDate === p.to;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() =>
                    setFilter((prev) => ({ ...prev, fromDate: p.from, toDate: p.to }))
                  }
                  className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[#1c3d31] text-[#f0d870]"
                      : "bg-[#f4efeb] text-[#1c3d31] hover:bg-[#e8dfd6]"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveCrossFilter && (
              <button
                type="button"
                onClick={() => setFilter(defaultFilter)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#1c3d31] text-[#f0d870] hover:bg-[#122a21] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Đặt lại bộ lọc
              </button>
            )}
            <button
              type="button"
              onClick={() => loadDashboard(filter)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border border-black/15 hover:bg-[#f4efeb] text-[#1c3d31] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Làm mới
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-black/5">
          <input
            type="date"
            value={filter.fromDate}
            onChange={(e) => setFilter((p) => ({ ...p, fromDate: e.target.value }))}
            className="text-xs px-3 py-2 rounded-xl border border-black/15 bg-[#faf8f5] text-[#1c3d31] tabular-nums"
            aria-label="Từ ngày"
          />

          <input
            type="date"
            value={filter.toDate}
            onChange={(e) => setFilter((p) => ({ ...p, toDate: e.target.value }))}
            className="text-xs px-3 py-2 rounded-xl border border-black/15 bg-[#faf8f5] text-[#1c3d31] tabular-nums"
            aria-label="Đến ngày"
          />

          <select
            value={filter.zoneCode ?? ""}
            onChange={(e) =>
              setFilter((p) => ({ ...p, zoneCode: e.target.value || null }))
            }
            className="text-xs px-3 py-2 rounded-xl border border-black/15 bg-[#faf8f5] text-[#1c3d31]"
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
            value={filter.deviceType ?? ""}
            onChange={(e) =>
              setFilter((p) => ({ ...p, deviceType: e.target.value || null }))
            }
            className="text-xs px-3 py-2 rounded-xl border border-black/15 bg-[#faf8f5] text-[#1c3d31]"
            aria-label="Lọc theo thiết bị"
          >
            <option value="">Tất cả thiết bị</option>
            <option value="MOBILE">Điện thoại</option>
            <option value="DESKTOP">Máy tính</option>
            <option value="TABLET">Máy tính bảng</option>
          </select>
        </div>

        {(filter.zoneCode || filter.utmSource || filter.deviceType || filter.securityEventType) && (
          <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
            <span className="text-[#6b7280] font-medium">Đang lọc:</span>
            {filter.zoneCode && (
              <button
                type="button"
                onClick={() => setFilter((p) => ({ ...p, zoneCode: null }))}
                className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-semibold cursor-pointer"
              >
                {ZONE_LABELS[filter.zoneCode] || filter.zoneCode} ×
              </button>
            )}
            {filter.utmSource && (
              <button
                type="button"
                onClick={() => setFilter((p) => ({ ...p, utmSource: null }))}
                className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 font-semibold cursor-pointer"
              >
                {UTM_LABELS[filter.utmSource] || filter.utmSource} ×
              </button>
            )}
            {filter.deviceType && (
              <button
                type="button"
                onClick={() => setFilter((p) => ({ ...p, deviceType: null }))}
                className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-900 font-semibold cursor-pointer"
              >
                {DEVICE_LABELS[filter.deviceType] || filter.deviceType} ×
              </button>
            )}
            {filter.securityEventType && (
              <button
                type="button"
                onClick={() => setFilter((p) => ({ ...p, securityEventType: null }))}
                className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-900 font-semibold cursor-pointer"
              >
                {SECURITY_LABELS[filter.securityEventType] || filter.securityEventType} ×
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 5 Chỉ số tổng quan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-black/10">
          <div className="flex items-center justify-between text-xs font-medium text-[#6b7280]">
            <span>Công suất phòng</span>
            <Activity className="w-4 h-4 text-[#1c3d31]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#1c3d31] tabular-nums">
            {overview ? `${overview.occupancyRatePct}%` : "—"}
          </div>
          <div className="mt-1 text-xs text-[#6b7280] tabular-nums">
            {overview
              ? `${overview.occupiedRoomNights.toLocaleString("vi-VN")} / ${overview.totalAvailableRoomNights.toLocaleString("vi-VN")} đêm`
              : "Đang tải..."}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/10">
          <div className="flex items-center justify-between text-xs font-medium text-[#6b7280]">
            <span>Doanh thu / phòng (RevPAR)</span>
            <TrendingUp className="w-4 h-4 text-[#d4af37]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#1c3d31] tabular-nums">
            {overview ? formatCompactVnd(Number(overview.revpar)) : "—"}
          </div>
          <div className="mt-1 text-xs text-[#6b7280] tabular-nums">
            {overview
              ? `Giá TB: ${formatCompactVnd(Number(overview.adr))}/đêm`
              : "Đang tải..."}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/10">
          <div className="flex items-center justify-between text-xs font-medium text-[#6b7280]">
            <span>Tổng doanh số (GMV)</span>
            <Wallet className="w-4 h-4 text-[#1c3d31]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#1c3d31] tabular-nums">
            {overview ? formatCompactVnd(Number(overview.gmv)) : "—"}
          </div>
          <div className="mt-1 text-xs text-[#6b7280] tabular-nums">
            {overview
              ? `${overview.completedBookings.toLocaleString("vi-VN")} đơn hoàn tất · Hủy ${overview.cancellationRatePct}%`
              : "Đang tải..."}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/10">
          <div className="flex items-center justify-between text-xs font-medium text-[#6b7280]">
            <span>Doanh thu ròng Sàn</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-800 tabular-nums">
            {overview
              ? formatCompactVnd(Number(overview.escrow.platformNetRevenue))
              : "—"}
          </div>
          <div className="mt-1 text-xs text-emerald-700 font-medium tabular-nums">
            {overview
              ? `Trả Chủ nhà: ${formatCompactVnd(Number(overview.escrow.host85Total))}`
              : "Đang tải..."}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/10">
          <div className="flex items-center justify-between text-xs font-medium text-[#6b7280]">
            <span>Tỷ lệ chuyển đổi</span>
            <ShieldAlert className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#1c3d31] tabular-nums">
            {overview ? `${overview.funnelConversionRatePct}%` : "—"}
          </div>
          <div className="mt-1 text-xs text-[#6b7280] tabular-nums">
            {overview
              ? `${overview.totalSecurityAlerts} cảnh báo vận hành`
              : "Đang tải..."}
          </div>
        </div>
      </div>

      {/* Biểu đồ 1: Công suất phòng & RevPAR */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-black/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#1c3d31]">
            Công suất phòng &amp; RevPAR theo mùa vụ
          </h2>
          <div className="flex flex-wrap gap-3 text-xs">
            {[
              { lbl: "Vía Bà", color: "#d4af37" },
              { lbl: "Tết", color: "#e11d48" },
              { lbl: "Lễ 30/04", color: "#7c3aed" },
              { lbl: "Cuối tuần / Ngày thường", color: "#1c3d31" },
            ].map((it) => (
              <span key={it.lbl} className="inline-flex items-center gap-1.5 text-[#4b5563]">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: it.color }} />
                {it.lbl}
              </span>
            ))}
          </div>
        </div>

        <EChartBox option={occRevparOption} height={320} />

        {occRevpar && occRevpar.seasonBreakdown.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-black/5">
            {occRevpar.seasonBreakdown.map((s) => (
              <div
                key={s.seasonTag}
                className="p-3 rounded-xl bg-[#faf8f5] border border-black/5 tabular-nums"
              >
                <div
                  className="text-xs font-bold truncate"
                  style={{ color: SEASON_COLORS[s.seasonTag] || "#1c3d31" }}
                >
                  {s.seasonLabel}
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-1">
                  <span className="text-base font-bold text-[#1c3d31]">
                    {s.avgOccupancyRatePct}%
                  </span>
                  <span className="text-xs font-semibold text-amber-800">
                    {formatCompactVnd(Number(s.avgRevpar))}
                  </span>
                </div>
                <div className="text-xs text-[#6b7280] mt-0.5">
                  {s.occupiedRoomNights.toLocaleString("vi-VN")} đêm phòng
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Biểu đồ 2: Bản đồ 4 Phân khu + Biểu đồ 3: Phễu chuyển đổi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 sm:p-6 border border-black/10 space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#1c3d31]" />
            <h2 className="text-base font-bold text-[#1c3d31]">
              Hiệu suất theo 4 phân khu An Giang
            </h2>
          </div>

          <ZoneGeoMap
            zones={zones}
            selectedZone={filter.zoneCode}
            onSelectZone={toggleZone}
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {zones.map((z) => {
              const active = filter.zoneCode === z.zoneCode;
              return (
                <button
                  key={z.zoneCode}
                  type="button"
                  onClick={() => toggleZone(z.zoneCode)}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer tabular-nums ${
                    active
                      ? "bg-[#1c3d31] text-white border-[#1c3d31]"
                      : "bg-[#faf8f5] text-[#1c3d31] border-black/10 hover:border-[#1c3d31]/50"
                  }`}
                >
                  <div className="text-xs font-bold truncate">{z.zoneName}</div>
                  <div
                    className={`text-xs mt-0.5 ${
                      active ? "text-[#f0d870]" : "text-[#6b7280]"
                    }`}
                  >
                    {formatCompactVnd(Number(z.gmv))} · {z.occupancyRatePct}%
                  </div>
                </button>
              );
            })}
          </div>

          {filter.zoneCode && (
            <div className="pt-3 border-t border-black/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1c3d31]">
                  <Building2 className="w-4 h-4 text-[#d4af37]" />
                  Chi tiết Homestay — {ZONE_LABELS[filter.zoneCode] || filter.zoneCode}
                </div>
                {drilldownLoading && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1c3d31]" />
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left tabular-nums">
                  <thead className="bg-[#f4efeb] text-[#1c3d31]">
                    <tr>
                      <th className="py-2 px-2.5 rounded-l-lg">Homestay</th>
                      <th className="py-2 px-2 text-right">Phòng</th>
                      <th className="py-2 px-2 text-right">Đơn hoàn tất</th>
                      <th className="py-2 px-2 text-right">Doanh số</th>
                      <th className="py-2 px-2.5 text-right rounded-r-lg">Đánh giá</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5">
                    {drilldownHomestays.map((h) => (
                      <tr key={h.homestayId} className="hover:bg-[#faf8f5]">
                        <td className="py-2 px-2.5 font-medium text-[#1c3d31]">
                          {h.homestayName}
                        </td>
                        <td className="py-2 px-2 text-right">{h.totalRooms}</td>
                        <td className="py-2 px-2 text-right">{h.completedBookings}</td>
                        <td className="py-2 px-2 text-right font-semibold">
                          {formatCompactVnd(Number(h.gmv))}
                        </td>
                        <td className="py-2 px-2.5 text-right text-amber-700 font-semibold">
                          {h.reviewCount > 0 ? `★ ${h.avgRating.toFixed(1)}` : "Chưa ĐG"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl p-5 sm:p-6 border border-black/10 space-y-4">
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-[#d4af37]" />
            <h2 className="text-base font-bold text-[#1c3d31]">
              Phễu chuyển đổi đặt phòng
            </h2>
          </div>

          <EChartBox option={funnelOption} height={310} />

          {funnelTraffic && funnelTraffic.deviceBreakdown.length > 0 && (
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-black/5">
              {funnelTraffic.deviceBreakdown.map((dev) => {
                const active = filter.deviceType === dev.deviceType;
                return (
                  <button
                    key={dev.deviceType}
                    type="button"
                    onClick={() =>
                      setFilter((p) => ({
                        ...p,
                        deviceType: p.deviceType === dev.deviceType ? null : dev.deviceType,
                      }))
                    }
                    className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer tabular-nums ${
                      active
                        ? "bg-[#1c3d31] text-white border-[#1c3d31]"
                        : "bg-[#faf8f5] text-[#1c3d31] border-black/10 hover:border-[#1c3d31]/40"
                    }`}
                  >
                    <div className="text-xs font-bold">
                      {DEVICE_LABELS[dev.deviceType] || dev.deviceType}
                    </div>
                    <div
                      className={`text-xs font-semibold mt-0.5 ${
                        active ? "text-[#f0d870]" : "text-[#374151]"
                      }`}
                    >
                      {dev.uniqueSessions.toLocaleString("vi-VN")} phiên
                    </div>
                    <div
                      className={`text-xs ${
                        active ? "text-emerald-200" : "text-[#6b7280]"
                      }`}
                    >
                      {dev.purchases} đơn
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Biểu đồ 4: Kênh tiếp thị & Dòng tiền + Biểu đồ 5: Nhật ký an toàn */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white rounded-2xl p-5 sm:p-6 border border-black/10 space-y-4">
          <h2 className="text-base font-bold text-[#1c3d31]">
            Nguồn khách hàng &amp; Cơ cấu dòng tiền
          </h2>

          {funnelTraffic && funnelTraffic.trafficBySource.length === 0 ? (
            <div className="h-[250px] rounded-xl bg-[#faf8f5] border border-dashed border-black/10 flex items-center justify-center p-6 text-center text-xs text-[#6b7280]">
              Chưa phát sinh dữ liệu nguồn khách hàng trong khoảng thời gian đã chọn.
            </div>
          ) : (
            <EChartBox
              option={trafficOption}
              height={250}
              onChartClick={(params) => {
                const data = params.data as { utmSource?: string } | undefined;
                if (data?.utmSource) toggleUtm(data.utmSource);
              }}
            />
          )}

          {overview && escrowSegments.length > 0 && (
            <div className="pt-3 border-t border-black/5 space-y-2.5 tabular-nums">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#1c3d31]">
                  Tổng thu: {formatCompactVnd(Number(overview.escrow.totalCollected))}
                </span>
                <span className="text-xs font-semibold text-emerald-700">
                  Ưu đãi Voucher: -{formatCompactVnd(Number(overview.escrow.voucherCostTotal))}
                </span>
              </div>
              <div className="h-3.5 w-full rounded-full overflow-hidden flex bg-[#f4efeb]">
                {escrowSegments.map((seg) => (
                  <div
                    key={seg.label}
                    style={{ width: `${seg.pct}%`, backgroundColor: seg.color }}
                    title={`${seg.label}: ${formatCompactVnd(seg.value)} (${seg.pct}%)`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {escrowSegments.map((seg) => (
                  <div key={seg.label} className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <div className="min-w-0">
                      <div className="text-[#6b7280] truncate">{seg.label}</div>
                      <div className="font-bold text-[#1c3d31]">
                        {formatCompactVnd(seg.value)} ({seg.pct}%)
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white rounded-2xl p-5 sm:p-6 border border-black/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#1c3d31]">
              Giám sát an toàn hệ thống
            </h2>
            {security && (
              <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 text-xs font-semibold border border-rose-200 tabular-nums">
                Lỗi thanh toán: {security.paymentErrorRatePct}% ({security.paymentFailedCount}/{security.paymentTotalCount})
              </span>
            )}
          </div>

          {security && security.byType.length === 0 ? (
            <div className="h-[225px] rounded-xl bg-emerald-50/50 border border-dashed border-emerald-200 flex items-center justify-center p-6 text-center text-xs text-emerald-800 font-medium">
              Hệ thống vận hành an toàn — chưa ghi nhận cảnh báo bất thường trong giai đoạn này.
            </div>
          ) : (
            <EChartBox
              option={securityOption}
              height={225}
              onChartClick={(params) => {
                const data = params.data as { eventType?: string } | undefined;
                if (data?.eventType) toggleSecurityType(data.eventType);
              }}
            />
          )}

          <div className="pt-2 border-t border-black/5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#1c3d31]">
                Nhật ký gần nhất ({security?.recentLogs.length ?? 0})
              </span>
              {filter.securityEventType && (
                <button
                  type="button"
                  onClick={() => setFilter((p) => ({ ...p, securityEventType: null }))}
                  className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                >
                  Hiện tất cả
                </button>
              )}
            </div>
            <div className="max-h-[170px] overflow-y-auto overflow-x-auto border border-black/10 rounded-xl">
              <table className="w-full text-xs text-left tabular-nums">
                <thead className="bg-[#f4efeb] text-[#1c3d31] sticky top-0">
                  <tr>
                    <th className="py-2 px-2.5">Sự kiện</th>
                    <th className="py-2 px-2">Địa chỉ IP</th>
                    <th className="py-2 px-2">Tài nguyên</th>
                    <th className="py-2 px-2.5">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {(security?.recentLogs ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-4 px-3 text-center text-[#6b7280]">
                        Chưa có bản ghi cảnh báo nào.
                      </td>
                    </tr>
                  ) : (
                    (security?.recentLogs ?? []).slice(0, 12).map((log) => (
                      <tr key={log.id} className="hover:bg-[#faf8f5]">
                        <td className="py-1.5 px-2.5 font-semibold text-rose-800 whitespace-nowrap">
                          {SECURITY_LABELS[log.eventType] || log.eventType}
                        </td>
                        <td className="py-1.5 px-2 font-mono text-[#374151] whitespace-nowrap">
                          {log.ipAddress}
                        </td>
                        <td
                          className="py-1.5 px-2 text-[#4b5563] max-w-[160px] truncate"
                          title={`${log.targetResource} — ${log.detail}`}
                        >
                          {log.targetResource}
                        </td>
                        <td className="py-1.5 px-2.5 text-[#6b7280] whitespace-nowrap">
                          {log.createdAt ? log.createdAt.replace("T", " ").slice(0, 16) : "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
