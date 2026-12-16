"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { EChartsCoreOption } from "echarts";
import {
  Activity,
  AlertTriangle,
  BarChart3,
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
import { formatVnd } from "@/lib/format";
import { getRecordedEvents } from "@/lib/tracking";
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

const DEFAULT_FILTER: AnalyticsFilter = {
  fromDate: "2026-01-01",
  toDate: "2026-06-30",
  zoneCode: null,
  utmSource: null,
  deviceType: null,
  securityEventType: null,
};

const SEASON_COLORS: Record<string, string> = {
  VIA_BA: "#b45309",
  TET: "#be123c",
  HOLIDAY_30_4: "#7c3aed",
  WEEKEND: "#1c3d31",
  WEEKDAY: "#64748b",
};

/**
 * Interactive BI Dashboard (TV3 — Data & Interactive Dashboard)
 * Tích hợp trực tiếp vào trang /admin bằng Apache ECharts + Leaflet Geo-map,
 * kết nối trực tiếp tới 05 SQL Views (V3/V4) qua /api/v1/admin/analytics/*.
 */
export function AnalyticsSlot() {
  const [filter, setFilter] = useState<AnalyticsFilter>(DEFAULT_FILTER);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [occRevpar, setOccRevpar] = useState<OccupancyRevparResponse | null>(null);
  const [zones, setZones] = useState<ZoneSummaryItem[]>([]);
  const [funnelTraffic, setFunnelTraffic] = useState<FunnelTrafficResponse | null>(null);
  const [security, setSecurity] = useState<SecurityMonitorResponse | null>(null);

  const [drilldownHomestays, setDrilldownHomestays] = useState<HomestayDrilldownItem[]>([]);
  const [drilldownLoading, setDrilldownLoading] = useState(false);
  const [liveBrowserEvents, setLiveBrowserEvents] = useState(0);

  useEffect(() => {
    setLiveBrowserEvents(getRecordedEvents().length);
    const onEv = () => setLiveBrowserEvents(getRecordedEvents().length);
    window.addEventListener("ag:tracking-event", onEv);
    return () => window.removeEventListener("ag:tracking-event", onEv);
  }, []);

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
          : "Không tải được dữ liệu Dashboard BI. Kiểm tra Backend (localhost:8080) và quyền ADMIN."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(filter);
  }, [filter, loadDashboard]);

  // Drill-down: tự động tải danh sách Homestay khi chọn 1 phân khu (Cross-filter)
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
      filter.fromDate !== DEFAULT_FILTER.fromDate ||
      filter.toDate !== DEFAULT_FILTER.toDate
  );

  // ============================================================================
  // BIỂU ĐỒ 1: OCCUPANCY RATE & REVPAR TIME-SERIES (COMBO BAR + LINE + DATAZOOM)
  // ============================================================================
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
              <div style="font-weight:700;color:#f0d870;margin-bottom:4px">${pt.stayDate} · ${pt.seasonTag}</div>
              <div>Công suất phòng: <b>${pt.occupancyRatePct}%</b> (${pt.occupiedRoomNights}/${pt.availableRooms} phòng)</div>
              <div>RevPAR: <b>${formatVnd(Number(pt.revpar))}</b></div>
              <div>ADR: <b>${formatVnd(Number(pt.adr))}</b></div>
              <div>Doanh thu phòng: <b>${formatCompactVnd(Number(pt.roomRevenue))}</b></div>
            </div>
          `;
        },
      },
      legend: {
        top: 0,
        left: "center",
        itemGap: 20,
        textStyle: { color: "#374151", fontSize: 11.5 },
      },
      grid: { left: 64, right: 62, top: 52, bottom: 62 },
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
        axisLabel: { color: "#6b7280", fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "RevPAR (VNĐ)",
          nameTextStyle: { color: "#6b7280", fontSize: 11 },
          axisLabel: {
            color: "#6b7280",
            fontSize: 11,
            formatter: (v: number) => `${Math.round(v / 1000)}k`,
          },
          splitLine: { lineStyle: { color: "#f3f4f6" } },
        },
        {
          type: "value",
          name: "Occupancy (%)",
          min: 0,
          max: 100,
          nameTextStyle: { color: "#6b7280", fontSize: 11 },
          axisLabel: { color: "#6b7280", fontSize: 11, formatter: "{value}%" },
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
          name: "Occupancy (%)",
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

  // ============================================================================
  // BIỂU ĐỒ 3: CONVERSION FUNNEL 5 BƯỚC (ECHARTS FUNNEL)
  // ============================================================================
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
              <div>Số phiên (sessions): <b>${st.uniqueSessions.toLocaleString("vi-VN")}</b></div>
              <div>Tỷ lệ so với bước 1: <b>${st.conversionFromTopPct}%</b></div>
              <div>Tỷ lệ qua từ bước trước: <b>${st.stepConversionPct}%</b></div>
            </div>
          `;
        },
      },
      series: [
        {
          name: "Phễu chuyển đổi",
          type: "funnel",
          left: "6%",
          right: "6%",
          top: 12,
          bottom: 12,
          minSize: "24%",
          maxSize: "100%",
          sort: "none",
          gap: 4,
          label: {
            show: true,
            position: "inside",
            color: "#ffffff",
            fontSize: 11.5,
            fontWeight: 600,
            formatter: (params: unknown) => {
              const idx = (params as { dataIndex?: number }).dataIndex ?? 0;
              const st = steps[idx];
              if (!st) return "";
              return `${st.eventName}: ${st.uniqueSessions.toLocaleString("vi-VN")} (${st.conversionFromTopPct}%)`;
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

  // ============================================================================
  // BIỂU ĐỒ 4: TRAFFIC ATTRIBUTION (UTM — CLICK ĐỂ CROSS-FILTER!)
  // ============================================================================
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
              <div>Lượt truy cập: <b>${s.pageViews.toLocaleString("vi-VN")}</b></div>
              <div>Đơn xác nhận: <b>${s.purchases.toLocaleString("vi-VN")}</b> (CR: <b>${s.conversionRatePct}%</b>)</div>
              <div>GMV đóng góp: <b>${formatCompactVnd(Number(s.attributedGmv))}</b></div>
              <div style="color:#d1d5db;font-size:11px;margin-top:3px">Bấm cột để lọc chéo Phễu</div>
            </div>
          `;
        },
      },
      grid: { left: 112, right: 24, top: 14, bottom: 26 },
      xAxis: {
        type: "value",
        axisLabel: {
          color: "#6b7280",
          fontSize: 11,
          formatter: (v: number) => `${Math.round(v / 1_000_000)}tr`,
        },
        splitLine: { lineStyle: { color: "#f3f4f6" } },
      },
      yAxis: {
        type: "category",
        data: reversed.map((s) => s.utmSource),
        axisLabel: { color: "#1c3d31", fontSize: 11.5, fontWeight: 600 },
      },
      series: [
        {
          name: "GMV đóng góp",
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

  // ============================================================================
  // BIỂU ĐỒ 5: SECURITY MONITOR (5 LOẠI CẢNH BÁO — CLICK LỌC BẢNG LOG!)
  // ============================================================================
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
              <div style="color:#d1d5db;font-size:11px">Bấm cột để lọc bảng log chi tiết bên dưới</div>
            </div>
          `;
        },
      },
      grid: { left: 40, right: 16, top: 18, bottom: 52 },
      xAxis: {
        type: "category",
        data: items.map((i) => SECURITY_LABELS[i.eventType] || i.eventType),
        axisLabel: {
          color: "#374151",
          fontSize: 10.5,
          interval: 0,
          rotate: 14,
        },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#6b7280", fontSize: 11 },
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

  // Escrow flow percentages for compact visual bar
  const escrowSegments = useMemo(() => {
    const e = overview?.escrow;
    if (!e || Number(e.totalCollected) <= 0) return [];
    const total = Number(e.totalCollected);
    return [
      { label: "Trả Host (85%)", value: Number(e.host85Total), color: "#1c3d31" },
      { label: "Lãi ròng Sàn", value: Number(e.platformNetRevenue), color: "#d4af37" },
      { label: "Đối tác Tour (80%)", value: Number(e.partnerCostTotal), color: "#2563eb" },
      { label: "Hoàn khách hủy", value: Number(e.totalRefunded), color: "#dc2626" },
    ].map((seg) => ({
      ...seg,
      pct: Math.max(0, Math.round((seg.value / total) * 1000) / 10),
    }));
  }, [overview]);

  return (
    <div className="space-y-6">
      {/* ================================================================= */}
      {/* TẦNG 1A: THANH BỘ LỌC ĐỘNG & CROSS-FILTERING                      */}
      {/* ================================================================= */}
      <div className="bg-white rounded-2xl p-5 border border-black/5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-[#d4af37]" />
            <div>
              <h2 className="font-serif text-xl font-bold text-[#1c3d31]">
                Interactive BI Dashboard — AnGiangStay
              </h2>
              <p className="text-xs text-[#6b7280]">
                Dữ liệu trực tiếp từ 05 SQL Views PostgreSQL 16 (lọc{" "}
                <code className="bg-[#f4efeb] px-1 rounded">is_demo = FALSE</code>) · Bấm vào Phân khu, Kênh UTM hoặc Loại cảnh báo để lọc chéo
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              SDK phiên này: {liveBrowserEvents} sự kiện
            </span>
            <button
              type="button"
              onClick={() => loadDashboard(filter)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border border-black/10 hover:bg-[#f4efeb] text-[#1c3d31] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Làm mới
            </button>
            {hasActiveCrossFilter && (
              <button
                type="button"
                onClick={() => setFilter(DEFAULT_FILTER)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#1c3d31] text-[#f0d870] hover:opacity-90 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Đặt lại bộ lọc
              </button>
            )}
          </div>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-2 border-t border-black/5">
          {/* Quick Period Presets */}
          <div className="lg:col-span-2 flex flex-wrap items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[#1c3d31] shrink-0" />
            {[
              { label: "Full 6T", from: "2026-01-01", to: "2026-06-30" },
              { label: "Quý 1", from: "2026-01-01", to: "2026-03-31" },
              { label: "Quý 2", from: "2026-04-01", to: "2026-06-30" },
              { label: "Vía Bà (T6)", from: "2026-06-01", to: "2026-06-30" },
            ].map((p) => {
              const active = filter.fromDate === p.from && filter.toDate === p.to;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() =>
                    setFilter((prev) => ({ ...prev, fromDate: p.from, toDate: p.to }))
                  }
                  className={`text-xs px-2.5 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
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

          <input
            type="date"
            value={filter.fromDate}
            onChange={(e) => setFilter((p) => ({ ...p, fromDate: e.target.value }))}
            className="text-xs px-3 py-1.5 rounded-xl border border-black/10 bg-[#faf8f5] text-[#1c3d31]"
            aria-label="Từ ngày"
          />

          <input
            type="date"
            value={filter.toDate}
            onChange={(e) => setFilter((p) => ({ ...p, toDate: e.target.value }))}
            className="text-xs px-3 py-1.5 rounded-xl border border-black/10 bg-[#faf8f5] text-[#1c3d31]"
            aria-label="Đến ngày"
          />

          <select
            value={filter.zoneCode ?? ""}
            onChange={(e) =>
              setFilter((p) => ({ ...p, zoneCode: e.target.value || null }))
            }
            className="text-xs px-3 py-1.5 rounded-xl border border-black/10 bg-[#faf8f5] text-[#1c3d31]"
            aria-label="Lọc theo phân khu"
          >
            <option value="">Tất cả 04 phân khu</option>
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
            className="text-xs px-3 py-1.5 rounded-xl border border-black/10 bg-[#faf8f5] text-[#1c3d31]"
            aria-label="Lọc theo thiết bị"
          >
            <option value="">Tất cả thiết bị</option>
            <option value="MOBILE">Mobile</option>
            <option value="DESKTOP">Desktop</option>
            <option value="TABLET">Tablet</option>
          </select>
        </div>

        {/* Active Cross-filter Chips */}
        {(filter.zoneCode || filter.utmSource || filter.deviceType || filter.securityEventType) && (
          <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
            <span className="text-[#6b7280] font-medium">Đang lọc chéo:</span>
            {filter.zoneCode && (
              <button
                type="button"
                onClick={() => setFilter((p) => ({ ...p, zoneCode: null }))}
                className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-semibold cursor-pointer"
              >
                Phân khu: {ZONE_LABELS[filter.zoneCode] || filter.zoneCode} ×
              </button>
            )}
            {filter.utmSource && (
              <button
                type="button"
                onClick={() => setFilter((p) => ({ ...p, utmSource: null }))}
                className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 font-semibold cursor-pointer"
              >
                UTM: {filter.utmSource} ×
              </button>
            )}
            {filter.deviceType && (
              <button
                type="button"
                onClick={() => setFilter((p) => ({ ...p, deviceType: null }))}
                className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-900 font-semibold cursor-pointer"
              >
                Thiết bị: {filter.deviceType} ×
              </button>
            )}
            {filter.securityEventType && (
              <button
                type="button"
                onClick={() => setFilter((p) => ({ ...p, securityEventType: null }))}
                className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-900 font-semibold cursor-pointer"
              >
                Cảnh báo: {SECURITY_LABELS[filter.securityEventType] || filter.securityEventType} ×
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

      {/* ================================================================= */}
      {/* TẦNG 1B: 05 THẺ KPI TỔNG QUAN                                     */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-black/5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-[#6b7280]">
            <span>Occupancy Rate</span>
            <Activity className="w-4 h-4 text-[#1c3d31]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#1c3d31]">
            {overview ? `${overview.occupancyRatePct}%` : "—"}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7280]">
            {overview
              ? `${overview.occupiedRoomNights.toLocaleString("vi-VN")} / ${overview.totalAvailableRoomNights.toLocaleString("vi-VN")} đêm phòng`
              : "Đang tải..."}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-[#6b7280]">
            <span>RevPAR / ADR</span>
            <TrendingUp className="w-4 h-4 text-[#d4af37]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#1c3d31]">
            {overview ? formatCompactVnd(Number(overview.revpar)) : "—"}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7280]">
            {overview
              ? `ADR: ${formatCompactVnd(Number(overview.adr))} · Lead time: ${overview.avgLeadTimeDays} ngày`
              : "Đang tải..."}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-[#6b7280]">
            <span>Tổng GMV (Hoàn thành)</span>
            <Wallet className="w-4 h-4 text-[#1c3d31]" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#1c3d31]">
            {overview ? formatCompactVnd(Number(overview.gmv)) : "—"}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7280]">
            {overview
              ? `${overview.completedBookings.toLocaleString("vi-VN")} hoàn thành · ${overview.cancelledBookings} hủy (${overview.cancellationRatePct}%)`
              : "Đang tải..."}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-[#6b7280]">
            <span>Lãi ròng Sàn (Escrow)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-800">
            {overview
              ? formatCompactVnd(Number(overview.escrow.platformNetRevenue))
              : "—"}
          </div>
          <div className="mt-1 text-[11px] text-emerald-700 font-medium">
            {overview
              ? `Cân bằng Escrow: lệch ${Number(overview.escrow.maxEscrowBalanceDiff)}đ`
              : "Đang tải..."}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-[#6b7280]">
            <span>Phễu &amp; An toàn</span>
            <ShieldAlert className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#1c3d31]">
            {overview ? `${overview.funnelConversionRatePct}%` : "—"}
          </div>
          <div className="mt-1 text-[11px] text-[#6b7280]">
            {overview
              ? `CR tổng phễu · ${overview.totalSecurityAlerts} cảnh báo an toàn`
              : "Đang tải..."}
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* TẦNG 2: BIỂU ĐỒ 1 — OCCUPANCY & REVPAR TIME-SERIES + 5 MÙA VỤ    */}
      {/* ================================================================= */}
      <div className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#1c3d31]">
              1. Biến động Công suất phòng (Occupancy Rate) &amp; RevPAR theo Mùa vụ
            </h3>
            <p className="text-xs text-[#6b7280]">
              Gom theo <code className="bg-[#f4efeb] px-1 rounded">booking_nights.stay_date</code> · Kéo thanh trượt bên dưới để phóng to từng đợt lễ Tết / 30-04 / Vía Bà
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px]">
            {[
              { lbl: "Vía Bà", color: "#d4af37" },
              { lbl: "Tết", color: "#e11d48" },
              { lbl: "Lễ 30/04", color: "#7c3aed" },
              { lbl: "Cuối tuần / Thường", color: "#1c3d31" },
            ].map((it) => (
              <span key={it.lbl} className="inline-flex items-center gap-1 text-[#4b5563]">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: it.color }} />
                {it.lbl}
              </span>
            ))}
          </div>
        </div>

        <EChartBox option={occRevparOption} height={320} />

        {/* 5 Season Cards */}
        {occRevpar && occRevpar.seasonBreakdown.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-black/5">
            {occRevpar.seasonBreakdown.map((s) => (
              <div
                key={s.seasonTag}
                className="p-3 rounded-xl bg-[#faf8f5] border border-black/5"
              >
                <div
                  className="text-[11px] font-bold truncate"
                  style={{ color: SEASON_COLORS[s.seasonTag] || "#1c3d31" }}
                >
                  {s.seasonLabel}
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-base font-bold text-[#1c3d31]">
                    {s.avgOccupancyRatePct}%
                  </span>
                  <span className="text-xs font-semibold text-amber-800">
                    {formatCompactVnd(Number(s.avgRevpar))}
                  </span>
                </div>
                <div className="text-[10.5px] text-[#6b7280] mt-0.5">
                  {s.dayCount} ngày · {s.occupiedRoomNights.toLocaleString("vi-VN")} đêm
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* TẦNG 3: BIỂU ĐỒ 2 (GEO-MAP + DRILL-DOWN) & BIỂU ĐỒ 3 (FUNNEL)     */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Biểu đồ 2: Geo-map 04 Phân khu + Drill-down */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-[#1c3d31]" />
              <div>
                <h3 className="font-serif text-lg font-bold text-[#1c3d31]">
                  2. Bản đồ Địa lý 04 Phân khu Du lịch An Giang (Cross-filter &amp; Drill-down)
                </h3>
                <p className="text-xs text-[#6b7280]">
                  Bấm trực tiếp vào bong bóng phân khu hoặc nút bên dưới để lọc chéo &amp; xem chi tiết Homestay
                </p>
              </div>
            </div>
          </div>

          <ZoneGeoMap
            zones={zones}
            selectedZone={filter.zoneCode}
            onSelectZone={toggleZone}
          />

          {/* Quick Zone Selector Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {zones.map((z) => {
              const active = filter.zoneCode === z.zoneCode;
              return (
                <button
                  key={z.zoneCode}
                  type="button"
                  onClick={() => toggleZone(z.zoneCode)}
                  className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${
                    active
                      ? "bg-[#1c3d31] text-white border-[#d4af37]"
                      : "bg-[#faf8f5] text-[#1c3d31] border-black/5 hover:border-[#1c3d31]/40"
                  }`}
                >
                  <div className="text-xs font-bold truncate">{z.zoneName}</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      active ? "text-[#f0d870]" : "text-[#6b7280]"
                    }`}
                  >
                    {formatCompactVnd(Number(z.gmv))} · {z.occupancyRatePct}%
                  </div>
                </button>
              );
            })}
          </div>

          {/* Drill-down Table when a zone is selected */}
          {filter.zoneCode && (
            <div className="pt-3 border-t border-black/10 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1c3d31]">
                  <Building2 className="w-4 h-4 text-[#d4af37]" />
                  Drill-down Homestay — {ZONE_LABELS[filter.zoneCode] || filter.zoneCode}
                </div>
                {drilldownLoading && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1c3d31]" />
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#f4efeb] text-[#1c3d31]">
                    <tr>
                      <th className="py-2 px-2.5 rounded-l-lg">Homestay</th>
                      <th className="py-2 px-2 text-right">Phòng</th>
                      <th className="py-2 px-2 text-right">Đơn HT</th>
                      <th className="py-2 px-2 text-right">GMV</th>
                      <th className="py-2 px-2.5 text-right rounded-r-lg">Sao</th>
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
                          ★ {h.avgRating.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Biểu đồ 3: Conversion Funnel 5 bước */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-[#d4af37]" />
            <div>
              <h3 className="font-serif text-lg font-bold text-[#1c3d31]">
                3. Phễu Chuyển đổi 05 Bước
              </h3>
              <p className="text-xs text-[#6b7280]">
                Gom theo <code className="bg-[#f4efeb] px-1 rounded">tracking_events.event_time</code> · Tự động cập nhật theo Phân khu / UTM / Thiết bị
              </p>
            </div>
          </div>

          <EChartBox option={funnelOption} height={310} />

          {/* Device breakdown pills */}
          {funnelTraffic && funnelTraffic.deviceBreakdown.length > 0 && (
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-black/5">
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
                    className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                      active
                        ? "bg-[#1c3d31] text-white border-[#d4af37]"
                        : "bg-[#faf8f5] text-[#1c3d31] border-black/5 hover:border-[#1c3d31]/30"
                    }`}
                  >
                    <div className="text-[11px] font-bold">{dev.deviceType}</div>
                    <div
                      className={`text-xs font-semibold mt-0.5 ${
                        active ? "text-[#f0d870]" : "text-[#374151]"
                      }`}
                    >
                      {dev.uniqueSessions.toLocaleString("vi-VN")} phiên
                    </div>
                    <div
                      className={`text-[10.5px] ${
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

      {/* ================================================================= */}
      {/* TẦNG 4: BIỂU ĐỒ 4 (TRAFFIC & ESCROW) & BIỂU ĐỒ 5 (SECURITY)      */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Biểu đồ 4: Traffic Attribution UTM & Cơ cấu Dòng tiền Escrow */}
        <div className="lg:col-span-6 bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-4">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#1c3d31]">
              4. Nguồn Traffic UTM &amp; Phân bổ Dòng tiền Escrow 85/15
            </h3>
            <p className="text-xs text-[#6b7280]">
              Bấm vào 1 kênh UTM bên dưới để lọc chéo tỷ lệ chuyển đổi Phễu của riêng kênh đó
            </p>
          </div>

          <EChartBox
            option={trafficOption}
            height={250}
            onChartClick={(params) => {
              const data = params.data as { utmSource?: string } | undefined;
              if (data?.utmSource) toggleUtm(data.utmSource);
            }}
          />

          {/* Escrow 85/15 Distribution Bar */}
          {overview && escrowSegments.length > 0 && (
            <div className="pt-3 border-t border-black/5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#1c3d31]">
                  Đối soát dòng tiền Escrow (Tổng thu:{" "}
                  {formatCompactVnd(Number(overview.escrow.totalCollected))})
                </span>
                <span className="text-[11px] font-semibold text-emerald-700">
                  Voucher Sàn chịu: -{formatCompactVnd(Number(overview.escrow.voucherCostTotal))}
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
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                {escrowSegments.map((seg) => (
                  <div key={seg.label} className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <div className="truncate">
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

        {/* Biểu đồ 5: Giám sát An toàn vận hành (Security Monitor) */}
        <div className="lg:col-span-6 bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#1c3d31]">
                5. Giám sát An toàn Vận hành (Security Monitor)
              </h3>
              <p className="text-xs text-[#6b7280]">
                Bấm vào 1 nhóm sự cố để lọc danh sách nhật ký chi tiết bên dưới
              </p>
            </div>
            {security && (
              <div className="flex items-center gap-2 text-[11px]">
                <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 font-semibold border border-rose-200">
                  Lỗi thanh toán: {security.paymentErrorRatePct}% ({security.paymentFailedCount}/{security.paymentTotalCount})
                </span>
              </div>
            )}
          </div>

          <EChartBox
            option={securityOption}
            height={225}
            onChartClick={(params) => {
              const data = params.data as { eventType?: string } | undefined;
              if (data?.eventType) toggleSecurityType(data.eventType);
            }}
          />

          {/* Recent Security Logs Table */}
          <div className="pt-2 border-t border-black/5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#1c3d31]">
                Nhật ký sự cố gần nhất ({security?.recentLogs.length ?? 0} bản ghi)
              </span>
              {filter.securityEventType && (
                <button
                  type="button"
                  onClick={() => setFilter((p) => ({ ...p, securityEventType: null }))}
                  className="text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer"
                >
                  Hiện tất cả 5 loại
                </button>
              )}
            </div>
            <div className="max-h-[160px] overflow-y-auto overflow-x-auto border border-black/5 rounded-xl">
              <table className="w-full text-[11px] text-left">
                <thead className="bg-[#f4efeb] text-[#1c3d31] sticky top-0">
                  <tr>
                    <th className="py-1.5 px-2.5">Loại sự cố</th>
                    <th className="py-1.5 px-2">IP</th>
                    <th className="py-1.5 px-2">Tài nguyên</th>
                    <th className="py-1.5 px-2.5">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {(security?.recentLogs ?? []).slice(0, 12).map((log) => (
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
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
