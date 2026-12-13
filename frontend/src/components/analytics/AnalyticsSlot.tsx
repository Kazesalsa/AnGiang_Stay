"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Activity, BarChart3, Filter, Globe, ShieldAlert } from "lucide-react";
import {
  getRecordedEvents,
  type FunnelEventType,
  type TrackingEventPayload,
} from "@/lib/tracking";

const FUNNEL_STEPS: { key: FunnelEventType; label: string }[] = [
  { key: "page_view", label: "1. Xem trang (page_view)" },
  { key: "product_view", label: "2. Xem Homestay (product_view)" },
  { key: "add_to_cart", label: "3. Chọn phòng / Voucher (add_to_cart)" },
  { key: "begin_checkout", label: "4. Bắt đầu đặt (begin_checkout)" },
  { key: "purchase", label: "5. Thanh toán xong (purchase)" },
];

/**
 * Module dành riêng để ghép Dashboard ECharts của SV3 mà không gây xung đột Git với các trang SV2.
 * Hiện tại hiển thị trực tiếp log phễu Event Tracking SDK (5 bước + UTM + Device) ghi nhận thực tế từ trình duyệt.
 */
export function AnalyticsSlot() {
  const [events, setEvents] = useState<TrackingEventPayload[]>([]);

  useEffect(() => {
    setEvents(getRecordedEvents());
    const handler = () => setEvents(getRecordedEvents());
    window.addEventListener("ag:tracking-event", handler);
    return () => window.removeEventListener("ag:tracking-event", handler);
  }, []);

  const funnelCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ev of events) {
      map[ev.event_type] = (map[ev.event_type] || 0) + 1;
    }
    return map;
  }, [events]);

  const utmSummary = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ev of events) {
      const k = `${ev.utm_source} / ${ev.utm_campaign}`;
      map[k] = (map[k] || 0) + 1;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [events]);

  const maxStep = Math.max(1, ...FUNNEL_STEPS.map((s) => funnelCounts[s.key] || 0));

  return (
    <div className="space-y-6">
      {/* Live Client Funnel Tracking Preview (SV2 SDK) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-[#d4af37]" />
              <h2 className="font-serif text-lg font-bold text-[#1c3d31]">
                Phễu Sự Kiện Ghi Nhận Từ Tracking SDK (Phiên hiện tại)
              </h2>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800">
              {events.length} sự kiện
            </span>
          </div>

          <div className="space-y-3">
            {FUNNEL_STEPS.map((step) => {
              const count = funnelCounts[step.key] || 0;
              const pct = Math.round((count / maxStep) * 100);
              return (
                <div key={step.key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#2c2c2c]">{step.label}</span>
                    <span className="font-bold text-[#1c3d31]">{count}</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#f4efeb] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#1c3d31] to-[#d4af37] transition-all duration-500"
                      style={{ width: `${Math.max(count > 0 ? 8 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#1c3d31]" />
            <h2 className="font-serif text-lg font-bold text-[#1c3d31]">
              Nguồn UTM & Thiết Bị Truy Cập
            </h2>
          </div>
          {utmSummary.length === 0 ? (
            <p className="text-xs text-[#6b7280]">
              Chưa có sự kiện nào. Thử truy cập trang kèm{" "}
              <code className="bg-[#f4efeb] px-1.5 py-0.5 rounded">
                ?utm_source=facebook&amp;utm_campaign=via_ba_2026
              </code>{" "}
              để kiểm tra tracking.
            </p>
          ) : (
            <div className="space-y-2">
              {utmSummary.slice(0, 6).map(([label, cnt]) => (
                <div
                  key={label}
                  className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-[#f4efeb]/70"
                >
                  <span className="font-medium text-[#1c3d31] truncate">{label}</span>
                  <span className="font-bold text-[#1c3d31] shrink-0">{cnt} events</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Plug-in Zone dành cho SV3 tích hợp 05 biểu đồ Apache ECharts từ BI Views V4 */}
      <div className="bg-white rounded-2xl p-6 border-2 border-dashed border-[#1c3d31]/20 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#d4af37]" />
            <h2 className="font-serif text-xl font-bold text-[#1c3d31]">
              Khu Vực Tích Hợp Dashboard BI ECharts (SV3)
            </h2>
          </div>
          <span className="text-xs px-3 py-1 rounded-full bg-[#1c3d31] text-[#f0d870] font-semibold">
            src/components/analytics/AnalyticsSlot.tsx
          </span>
        </div>
        <p className="text-xs text-[#6b7280] leading-relaxed">
          SV3 chỉ cần bổ sung các biểu đồ tương tác Apache ECharts tại thư mục{" "}
          <code className="bg-[#f4efeb] px-1.5 py-0.5 rounded">src/components/analytics/</code>{" "}
          nối với API <code className="bg-[#f4efeb] px-1.5 py-0.5 rounded">/api/v1/admin/analytics/*</code>{" "}
          (dựa trên 5 SQL Views V4) mà không ảnh hưởng các màn hình Frontend khác:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {[
            { icon: Activity, name: "1. Occupancy & RevPAR", desc: "Time-series Q1–Q2/2026" },
            { icon: Globe, name: "2. Geo-map 04 Phân khu", desc: "Doanh thu & công suất" },
            { icon: Filter, name: "3. Conversion Funnel", desc: "5 bước 100→7%" },
            { icon: BarChart3, name: "4. Traffic Attribution", desc: "UTM, Blog SEO, Device" },
            { icon: ShieldAlert, name: "5. Security Monitor", desc: "400 cảnh báo an toàn" },
          ].map((c) => (
            <div key={c.name} className="p-3.5 rounded-xl bg-[#f4efeb]/80 border border-black/5">
              <c.icon className="w-4 h-4 text-[#1c3d31] mb-1.5" />
              <div className="font-bold text-[#1c3d31]">{c.name}</div>
              <div className="text-[11px] text-[#6b7280] mt-0.5">{c.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
