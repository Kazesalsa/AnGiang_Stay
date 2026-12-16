"use client";

import React, { useEffect, useRef } from "react";
import type L from "leaflet";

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
  className?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function createPinHtml(type: "homestay" | "attraction", selected: boolean): string {
  const isHomestay = type === "homestay";
  const bg = isHomestay ? "#d4af37" : "#1c3d31";
  const text = isHomestay ? "#122a21" : "#ffffff";
  const size = selected ? 42 : isHomestay ? 36 : 30;
  const glyph = isHomestay ? "⌂" : "★";

  return `
    <div style="
      width:${size}px;
      height:${size}px;
      background:${bg};
      color:${text};
      border:2.5px solid #ffffff;
      border-radius:50% 50% 50% 0;
      transform:rotate(-45deg);
      box-shadow:0 6px 16px rgba(18,42,33,0.35);
      display:flex;
      align-items:center;
      justify-content:center;
      transition:transform 0.2s ease;
    ">
      <span style="transform:rotate(45deg);font-size:${selected ? 17 : 14}px;font-weight:700;line-height:1;">
        ${glyph}
      </span>
    </div>
  `;
}

export function LeafletMap({
  markers,
  center = [10.55, 105.12],
  zoom = 10,
  selectedId,
  onSelect,
  className = "w-full h-[420px]",
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Khởi tạo map đúng 1 lần, cleanup triệt để tránh lỗi React 19 StrictMode double-mount
  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      const container = containerRef.current;
      if (!container || mapRef.current) return;

      const leafletModule = await import("leaflet");
      if (cancelled || !containerRef.current) return;
      const Leaflet = leafletModule.default;
      leafletRef.current = Leaflet;

      const map = Leaflet.map(containerRef.current, {
        center,
        zoom,
        scrollWheelZoom: true,
      });

      Leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(map);

      const group = Leaflet.layerGroup().addTo(map);
      mapRef.current = map;
      layerRef.current = group;

      // Render markers ngay sau khi khởi tạo xong
      renderMarkers(Leaflet, group, markers, selectedId);

      // Đảm bảo tiles và markers tính đúng kích thước sau khi layout ổn định
      requestAnimationFrame(() => {
        if (!cancelled && mapRef.current) {
          mapRef.current.invalidateSize();
        }
      });
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const renderMarkers = (
    Leaflet: typeof L,
    group: L.LayerGroup,
    items: MapMarkerItem[],
    activeId?: string | null
  ) => {
    group.clearLayers();
    for (const item of items) {
      if (!Number.isFinite(item.lat) || !Number.isFinite(item.lng)) continue;
      const isSelected = activeId === item.id;
      const iconSize = isSelected ? 42 : item.type === "homestay" ? 36 : 30;

      const icon = Leaflet.divIcon({
        className: "ag-leaflet-pin",
        html: createPinHtml(item.type, isSelected),
        iconSize: [iconSize, iconSize],
        iconAnchor: [iconSize / 2, iconSize],
        popupAnchor: [0, -iconSize + 4],
      });

      const badgeLabel =
        item.type === "homestay" ? "HOMESTAY" : escapeHtml(item.category || "ĐIỂM THAM QUAN");
      const badgeBg = item.type === "homestay" ? "#d4af37" : "#1c3d31";
      const badgeColor = item.type === "homestay" ? "#122a21" : "#ffffff";

      const popupHtml = `
        <div style="padding:12px 14px;font-family:var(--font-be-vietnam),sans-serif;min-width:210px;">
          <div style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;letter-spacing:0.06em;background:${badgeBg};color:${badgeColor};margin-bottom:6px;">
            ${badgeLabel}
          </div>
          <div style="font-weight:700;font-size:14px;color:#1c3d31;margin-bottom:4px;line-height:1.3;">
            ${escapeHtml(item.title)}
          </div>
          ${
            item.subtitle
              ? `<div style="font-size:12px;color:#6b7280;margin-bottom:6px;">${escapeHtml(item.subtitle)}</div>`
              : ""
          }
          ${
            item.priceText
              ? `<div style="font-size:13px;font-weight:700;color:#1c3d31;margin-bottom:8px;">${escapeHtml(item.priceText)}</div>`
              : ""
          }
          ${
            item.href
              ? `<a href="${escapeHtml(item.href)}" style="display:block;text-align:center;background:#1c3d31;color:#fff;padding:7px 10px;border-radius:999px;font-size:12px;font-weight:600;text-decoration:none;">Xem chi tiết →</a>`
              : ""
          }
        </div>
      `;

      const marker = Leaflet.marker([item.lat, item.lng], { icon })
        .bindPopup(popupHtml, { maxWidth: 250 })
        .on("click", () => {
          onSelectRef.current?.(item);
        });

      marker.addTo(group);
      if (isSelected) {
        marker.openPopup();
      }
    }
  };

  // Cập nhật markers khi danh sách hoặc mục chọn thay đổi
  useEffect(() => {
    if (!leafletRef.current || !layerRef.current) return;
    renderMarkers(leafletRef.current, layerRef.current, markers, selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers, selectedId]);

  // Di chuyển camera mượt khi chọn 1 điểm cụ thể
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (selectedId) {
      const target = markers.find((m) => m.id === selectedId);
      if (target) {
        map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 13), {
          duration: 0.7,
        });
      }
    }
  }, [selectedId, markers]);

  // Cập nhật center khi lọc phân khu
  useEffect(() => {
    const map = mapRef.current;
    if (!map || selectedId) return;
    map.setView(center, zoom, { animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center[0], center[1], zoom]);

  return (
    <div className={`relative z-0 isolate overflow-hidden ${className}`}>
      <div
        ref={containerRef}
        className="w-full h-full"
        aria-label="Bản đồ tương tác An Giang"
      />
    </div>
  );
}
