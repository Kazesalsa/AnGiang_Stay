"use client";

import React, { useEffect, useRef } from "react";
import type L from "leaflet";
import { formatCompactVnd, type ZoneSummaryItem } from "./analytics-api";

interface ZoneGeoMapProps {
  zones: ZoneSummaryItem[];
  selectedZone: string | null;
  onSelectZone: (zoneCode: string) => void;
}

/**
 * Biểu đồ 2 — Bản đồ GPS 04 Phân khu An Giang (Leaflet Bubble Map):
 * - Kích thước bong bóng tỷ lệ theo GMV, màu sắc theo công suất phòng (Occupancy Rate).
 * - Bấm vào bất kỳ phân khu nào để Cross-filter toàn Dashboard + mở Drill-down Homestay.
 */
export function ZoneGeoMap({
  zones,
  selectedZone,
  onSelectZone,
}: ZoneGeoMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectZone);
  onSelectRef.current = onSelectZone;

  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      const leaflet = (await import("leaflet")).default;
      if (cancelled || !containerRef.current || mapRef.current) return;

      const map = leaflet.map(containerRef.current, {
        center: [10.52, 105.16],
        zoom: 10,
        scrollWheelZoom: false,
      });

      leaflet
        .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap",
          maxZoom: 15,
        })
        .addTo(map);

      mapRef.current = map;
      layerRef.current = leaflet.layerGroup().addTo(map);
      renderBubbles(leaflet, zones, selectedZone);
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

  function renderBubbles(
    leaflet: typeof L,
    items: ZoneSummaryItem[],
    activeZone: string | null
  ) {
    if (!layerRef.current) return;
    layerRef.current.clearLayers();
    if (items.length === 0) return;

    const maxGmv = Math.max(1, ...items.map((z) => Number(z.gmv || 0)));

    for (const z of items) {
      const isSelected = activeZone === z.zoneCode;
      const gmvRatio = Math.sqrt(Math.max(0.15, Number(z.gmv || 0) / maxGmv));
      const radius = 16 + gmvRatio * 20;
      const fillColor =
        z.occupancyRatePct >= 60
          ? "#1c3d31"
          : z.occupancyRatePct >= 54
          ? "#2f6b55"
          : "#c79a2b";

      const circle = leaflet.circleMarker([z.centerLat, z.centerLng], {
        radius,
        color: isSelected ? "#d4af37" : "#ffffff",
        weight: isSelected ? 4 : 2,
        fillColor,
        fillOpacity: isSelected ? 0.92 : 0.78,
      });

      circle.bindTooltip(
        `<div style="font-size:12px;line-height:1.45;min-width:170px">
          <div style="font-weight:700;color:#1c3d31;margin-bottom:4px">${z.zoneName}</div>
          <div>GMV: <b>${formatCompactVnd(Number(z.gmv))}</b></div>
          <div>Occupancy: <b>${z.occupancyRatePct}%</b> · RevPAR: <b>${formatCompactVnd(Number(z.revpar))}</b></div>
          <div>${z.totalHomestays} homestay · ${z.totalRooms} phòng · ★ ${z.avgRating}</div>
          <div style="color:#6b7280;font-size:11px;margin-top:3px">Bấm để lọc chéo &amp; xem chi tiết</div>
        </div>`,
        { direction: "top", sticky: true }
      );

      circle.on("click", () => {
        onSelectRef.current(z.zoneCode);
      });

      circle.addTo(layerRef.current);

      // Permanent label badge beneath marker
      leaflet
        .marker([z.centerLat - 0.035, z.centerLng], {
          interactive: false,
          icon: leaflet.divIcon({
            className: "ag-zone-map-label",
            html: `<div style="white-space:nowrap;font-size:10.5px;font-weight:700;color:${
              isSelected ? "#92400e" : "#1c3d31"
            };background:rgba(255,255,255,0.92);padding:2px 6px;border-radius:999px;border:1px solid ${
              isSelected ? "#d4af37" : "rgba(28,61,49,0.2)"
            };box-shadow:0 1px 3px rgba(0,0,0,0.08);transform:translateX(-50%)">${
              z.zoneName
            } (${z.occupancyRatePct}%)</div>`,
            iconSize: [0, 0],
          }),
        })
        .addTo(layerRef.current);
    }
  }

  useEffect(() => {
    let active = true;
    async function sync() {
      if (!layerRef.current) return;
      const leaflet = (await import("leaflet")).default;
      if (!active) return;
      renderBubbles(leaflet, zones, selectedZone);
    }
    sync();
    return () => {
      active = false;
    };
  }, [zones, selectedZone]);

  return (
    <div
      ref={containerRef}
      className="w-full h-[310px] rounded-xl overflow-hidden border border-black/10 z-0"
    />
  );
}
