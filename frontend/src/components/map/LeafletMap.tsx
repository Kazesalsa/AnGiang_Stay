"use client";

import React, { useEffect, useRef, useState } from "react";
import type L from "leaflet";
import "leaflet/dist/leaflet.css";
import { safeMediaUrl } from "@/lib/media";

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  category?: string;
  type: "homestay" | "attraction";
  href?: string;
  priceText?: string;
  rating?: number;
}

interface LeafletMapProps {
  markers: MapMarkerItem[];
  center?: [number, number];
  zoom?: number;
  selectedId?: string | null;
  onSelect?: (item: MapMarkerItem) => void;
  onPickLocation?: (lat: number, lng: number) => void;
  userLocation?: { lat: number; lng: number } | null;
  focusUserTick?: number;
  className?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const THEME = {
  homestay: { bg: "#d4af37", fg: "#122a21", size: 36, glyph: "⌂", label: "HOMESTAY" },
  attraction: { bg: "#1c3d31", fg: "#ffffff", size: 30, glyph: "★", label: "ĐIỂM THAM QUAN" },
} as const;

function createPinHtml(type: MapMarkerItem["type"], selected: boolean, size: number): string {
  const { bg, fg, glyph } = THEME[type];
  return `<div style="width:${size}px;height:${size}px;background:${bg};color:${fg};border:2.5px solid #fff;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 6px 16px rgba(18,42,33,0.35);display:flex;align-items:center;justify-content:center;transition:transform 0.2s ease;"><span style="transform:rotate(45deg);font-size:${selected ? 17 : 14}px;font-weight:700;line-height:1;">${glyph}</span></div>`;
}

/** Mọi giá trị chèn vào popup đều được escape; href chỉ nhận "/..." nội bộ hoặc http(s). */
function createPopupHtml(raw: MapMarkerItem): string {
  const item = { ...raw, href: safeMediaUrl(raw.href) || undefined };
  const { bg, fg, label } = THEME[item.type];
  const badge = item.type === "homestay" ? label : escapeHtml(item.category || label);
  const line = (text: string | undefined, style: string) =>
    text ? `<div style="${style}">${escapeHtml(text)}</div>` : "";
  return `<div style="padding:12px 14px;font-family:var(--font-be-vietnam),sans-serif;min-width:210px;">
    <div style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;letter-spacing:0.06em;background:${bg};color:${fg};margin-bottom:6px;">${badge}</div>
    <div style="font-weight:700;font-size:14px;color:#1c3d31;margin-bottom:4px;line-height:1.3;">${escapeHtml(item.title)}</div>
    ${line(item.subtitle, "font-size:12px;color:#6b7280;margin-bottom:6px;")}
    ${line(item.priceText, "font-size:13px;font-weight:700;color:#1c3d31;margin-bottom:8px;")}
    ${item.href ? `<a href="${escapeHtml(item.href)}" style="display:block;text-align:center;background:#1c3d31;color:#fff;padding:7px 10px;border-radius:999px;font-size:12px;font-weight:600;text-decoration:none;">Xem chi tiết →</a>` : ""}
  </div>`;
}

export function LeafletMap({
  markers,
  center = [10.55, 105.12],
  zoom = 10,
  selectedId,
  onSelect,
  onPickLocation,
  userLocation = null,
  focusUserTick = 0,
  className = "w-full h-[420px]",
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onPickRef = useRef(onPickLocation);
  onPickRef.current = onPickLocation;
  const [ready, setReady] = useState(false);
  const [tileError, setTileError] = useState(false);

  // Khởi tạo map đúng 1 lần, cleanup triệt để tránh lỗi React 19 StrictMode double-mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const container = containerRef.current;
      if (!container || mapRef.current) return;
      const Leaflet = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;
      const map = Leaflet.map(containerRef.current, { center, zoom, scrollWheelZoom: true });
      const tiles = Leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(map);
      tiles.on("tileerror", () => !cancelled && setTileError(true));
      tiles.on("tileload", () => !cancelled && setTileError(false));
      map.on("click", (e: L.LeafletMouseEvent) => {
        onPickRef.current?.(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
      });
      tileRef.current = tiles;
      leafletRef.current = Leaflet;
      mapRef.current = map;
      layerRef.current = Leaflet.layerGroup().addTo(map);
      userLayerRef.current = Leaflet.layerGroup().addTo(map);
      setReady(true);
      requestAnimationFrame(() => !cancelled && mapRef.current?.invalidateSize());
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = layerRef.current = userLayerRef.current = tileRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Vẽ lại markers khi danh sách hoặc mục chọn thay đổi
  useEffect(() => {
    const Leaflet = leafletRef.current;
    const group = layerRef.current;
    if (!ready || !Leaflet || !group) return;
    group.clearLayers();
    for (const item of markers) {
      if (!Number.isFinite(item.lat) || !Number.isFinite(item.lng)) continue;
      const selected = selectedId === item.id;
      const size = selected ? 42 : THEME[item.type].size;
      const marker = Leaflet.marker([item.lat, item.lng], {
        icon: Leaflet.divIcon({
          className: "ag-leaflet-pin",
          html: createPinHtml(item.type, selected, size),
          iconSize: [size, size],
          iconAnchor: [size / 2, size],
          popupAnchor: [0, -size + 4],
        }),
      })
        .bindPopup(createPopupHtml(item), { maxWidth: 250 })
        .on("click", () => onSelectRef.current?.(item));
      marker.addTo(group);
      if (selected) marker.openPopup();
    }
  }, [ready, markers, selectedId]);

  // Di chuyển camera mượt khi chọn 1 điểm cụ thể
  useEffect(() => {
    const map = mapRef.current;
    const target = selectedId ? markers.find((m) => m.id === selectedId) : null;
    if (ready && map && target)
      map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 13), { duration: 0.7 });
  }, [ready, selectedId, markers]);

  // Cập nhật center khi lọc phân khu
  useEffect(() => {
    if (ready && !selectedId) mapRef.current?.setView(center, zoom, { animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, center[0], center[1], zoom]);

  // Hiển thị chấm định vị GPS của người dùng
  useEffect(() => {
    const Leaflet = leafletRef.current;
    const group = userLayerRef.current;
    if (!ready || !Leaflet || !group) return;
    group.clearLayers();
    if (!userLocation || !Number.isFinite(userLocation.lat) || !Number.isFinite(userLocation.lng))
      return;
    const marker = Leaflet.marker([userLocation.lat, userLocation.lng], {
      icon: Leaflet.divIcon({
        className: "ag-user-location-pin",
        html: `<div style="position:relative;width:20px;height:20px;display:flex;align-items:center;justify-content:center;"><span style="position:absolute;inset:-6px;border-radius:999px;background:rgba(37,99,235,0.25);"></span><span style="width:14px;height:14px;border-radius:999px;background:#2563eb;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(37,99,235,0.55);"></span></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      }),
    }).bindPopup(
      `<div style="padding:10px 12px;font-family:var(--font-be-vietnam),sans-serif;font-size:12px;"><strong style="color:#1d4ed8;">Vị trí hiện tại của bạn</strong><div style="color:#6b7280;margin-top:2px;">${userLocation.lat.toFixed(5)}, ${userLocation.lng.toFixed(5)}</div></div>`,
    );
    marker.addTo(group);
  }, [ready, userLocation]);

  // Di chuyển camera về vị trí người dùng khi người dùng bấm nút định vị
  useEffect(() => {
    if (!ready || !focusUserTick || !userLocation) return;
    mapRef.current?.flyTo([userLocation.lat, userLocation.lng], 13, { duration: 0.75 });
  }, [ready, focusUserTick, userLocation]);

  return (
    <div className={`relative z-0 isolate overflow-hidden ${className}`}>
      <div
        ref={containerRef}
        role="region"
        className="w-full h-full"
        aria-label="Bản đồ tương tác An Giang"
      />
      {tileError && (
        <div
          role="status"
          className="absolute top-3 left-1/2 -translate-x-1/2 z-[500] max-w-[92%] rounded-xl bg-amber-50/95 border border-amber-300 px-3 py-2 text-xs text-amber-950 shadow-md flex items-center gap-2.5"
        >
          <span>Không tải được nền bản đồ OpenStreetMap.</span>
          <button
            type="button"
            onClick={() => {
              setTileError(false);
              tileRef.current?.redraw();
            }}
            className="px-2.5 py-1 rounded-full bg-[#1c3d31] text-white font-semibold hover:bg-[#122a21] cursor-pointer shrink-0"
          >
            Tải lại
          </button>
        </div>
      )}
    </div>
  );
}
