"use client";

import React, { useEffect, useRef } from "react";
import type L from "leaflet";
import "leaflet/dist/leaflet.css";
import { esc, formatCompactVnd, type ZoneSummaryItem } from "./analytics-api";

/** Bản đồ bong bóng 4 phân khu: kích thước theo GMV, màu theo công suất; bấm để lọc chéo. */
export function ZoneGeoMap({
  zones,
  selectedZone,
  onSelectZone,
}: {
  zones: ZoneSummaryItem[];
  selectedZone: string | null;
  onSelectZone: (zoneCode: string) => void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const latest = useRef({ zones, selectedZone, onSelectZone });
  latest.current = { zones, selectedZone, onSelectZone };

  function draw(L: typeof import("leaflet")) {
    const { zones: items, selectedZone: active } = latest.current;
    if (!layer.current) return;
    layer.current.clearLayers();
    const maxGmv = Math.max(1, ...items.map((z) => Number(z.gmv || 0)));
    for (const z of items) {
      const sel = active === z.zoneCode,
        occ = z.occupancyRatePct;
      L.circleMarker([z.centerLat, z.centerLng], {
        radius: 16 + Math.sqrt(Math.max(0.15, Number(z.gmv || 0) / maxGmv)) * 20,
        color: sel ? "#d4af37" : "#ffffff",
        weight: sel ? 4 : 2,
        fillColor: occ >= 60 ? "#1c3d31" : occ >= 54 ? "#2f6b55" : "#c79a2b",
        fillOpacity: sel ? 0.92 : 0.78,
      })
        .bindTooltip(
          `<div style="font-size:12px;line-height:1.45;min-width:170px"><div style="font-weight:700;color:#1c3d31;margin-bottom:4px">${esc(z.zoneName)}</div><div>GMV: <b>${formatCompactVnd(Number(z.gmv))}</b></div><div>Occupancy: <b>${esc(occ)}%</b> · RevPAR: <b>${formatCompactVnd(Number(z.revpar))}</b></div><div>${esc(z.totalHomestays)} homestay · ${esc(z.totalRooms)} phòng · ★ ${esc(z.avgRating)}</div><div style="color:#6b7280;font-size:11px;margin-top:3px">Bấm để lọc chéo &amp; xem chi tiết</div></div>`,
          { direction: "top", sticky: true },
        )
        .on("click", () => latest.current.onSelectZone(z.zoneCode))
        .addTo(layer.current);
      L.marker([z.centerLat - 0.035, z.centerLng], {
        interactive: false,
        icon: L.divIcon({
          className: "ag-zone-map-label",
          iconSize: [0, 0],
          html: `<div style="white-space:nowrap;font-size:12px;font-weight:700;color:${sel ? "#92400e" : "#1c3d31"};background:rgba(255,255,255,0.94);padding:2px 8px;border-radius:999px;border:1px solid ${sel ? "#d4af37" : "rgba(28,61,49,0.22)"};transform:translateX(-50%)">${esc(z.zoneName)} (${esc(occ)}%)</div>`,
        }),
      }).addTo(layer.current);
    }
  }

  useEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    import("leaflet").then(({ default: L }) => {
      if (cancelled || !box.current || map.current) return;
      const m = L.map(box.current, { center: [10.52, 105.16], zoom: 10, scrollWheelZoom: false });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 15,
      }).addTo(m);
      map.current = m;
      layer.current = L.layerGroup().addTo(m);
      draw(L);
      requestAnimationFrame(() => {
        if (!cancelled) m.invalidateSize();
      });
      if (typeof ResizeObserver !== "undefined" && box.current) {
        ro = new ResizeObserver(() => {
          if (!cancelled) m.invalidateSize();
        });
        ro.observe(box.current);
      }
    });
    return () => {
      cancelled = true;
      ro?.disconnect();
      map.current?.remove();
      map.current = layer.current = null;
    };
  }, []);

  useEffect(() => {
    if (layer.current) import("leaflet").then((m) => draw(m.default));
  }, [zones, selectedZone]);
  return (
    <div
      ref={box}
      className="w-full h-[310px] rounded-xl overflow-hidden border border-black/10 z-0"
    />
  );
}
