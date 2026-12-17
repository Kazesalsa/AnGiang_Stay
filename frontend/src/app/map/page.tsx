"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, Check, Copy, ExternalLink, MapPin, Search, Star, X } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { LeafletMap, type MapMarkerItem } from "@/components/map/LeafletMap";
import { api } from "@/lib/api";
import { buildGoogleMapsUrl, copyTextToClipboard, formatVnd, ZONE_META } from "@/lib/format";
import {
  getAttractionImage,
  getHomestayAddress,
  getHomestayImage,
  handleImageFallback,
} from "@/lib/media";
import type { Attraction, HomestaySummary, ZoneCode } from "@/types/api";

const ZONE_CHIPS: { code: ZoneCode | ""; label: string }[] = [
  { code: "", label: "Tất cả An Giang" },
  { code: "CHAU_DOC", label: "Châu Đốc" },
  { code: "TINH_BIEN", label: "Tịnh Biên" },
  { code: "TRI_TON", label: "Tri Tôn" },
  { code: "LONG_XUYEN", label: "Long Xuyên" },
];

export default function InteractiveMapPage() {
  const [homestays, setHomestays] = useState<HomestaySummary[]>([]);
  const [attractions, setAttractions] = useState<Attraction[]>([]);
  const [zoneCode, setZoneCode] = useState<ZoneCode | "">("");
  const [filterType, setFilterType] = useState<"all" | "homestay" | "attraction">("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedMapId, setCopiedMapId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      api.public.homestays({ page: 0, size: 50 }),
      api.public.attractions(),
    ]).then(([hRes, aRes]) => {
      if (!active) return;
      if (hRes.status === "fulfilled") {
        setHomestays(hRes.value.content);
      }
      if (aRes.status === "fulfilled") {
        setAttractions(aRes.value);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const markers: MapMarkerItem[] = useMemo(() => {
    const kw = search.trim().toLowerCase();
    const list: MapMarkerItem[] = [];

    if (filterType === "all" || filterType === "homestay") {
      for (const h of homestays) {
        const addr = getHomestayAddress(h.id, h.zoneName);
        if (zoneCode && h.zoneCode !== zoneCode) continue;
        if (
          kw &&
          !h.name.toLowerCase().includes(kw) &&
          !h.zoneName.toLowerCase().includes(kw) &&
          !addr.toLowerCase().includes(kw)
        )
          continue;
        list.push({
          id: `hs-${h.id}`,
          lat: Number(h.lat),
          lng: Number(h.lng),
          title: h.name,
          subtitle: addr,
          category: "Homestay",
          type: "homestay",
          href: `/homestays/${h.slug}`,
          priceText: `${formatVnd(h.minBasePrice)} / đêm`,
          rating: h.reviewCount > 0 ? Number(h.avgRating) : undefined,
        });
      }
    }

    if (filterType === "all" || filterType === "attraction") {
      for (const a of attractions) {
        if (zoneCode && a.zoneCode !== zoneCode) continue;
        if (kw && !a.name.toLowerCase().includes(kw) && !a.category.toLowerCase().includes(kw))
          continue;
        list.push({
          id: `at-${a.id}`,
          lat: Number(a.lat),
          lng: Number(a.lng),
          title: a.name,
          subtitle: a.zoneName,
          category: a.category,
          type: "attraction",
        });
      }
    }

    return list;
  }, [homestays, attractions, zoneCode, filterType, search]);

  const selectedItem = markers.find((m) => m.id === selectedId) || null;
  const mapCenter: [number, number] = zoneCode
    ? ZONE_META[zoneCode].center
    : [10.55, 105.12];

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-white">
      <SiteHeader solid />

      <div className="flex-1 pt-20 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Sidebar */}
        <aside className="w-full lg:w-[360px] shrink-0 bg-white border-r border-black/10 flex flex-col h-[42vh] lg:h-full overflow-hidden">
          <div className="bg-[#1c3d31] text-white px-5 py-4">
            <h1 className="font-serif text-lg font-bold text-[#f0d870]">
              Bản Đồ Du Lịch An Giang
            </h1>
          </div>

          <div className="p-4 space-y-3 border-b border-black/5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6b7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm homestay, Miếu Bà, Trà Sư..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#f4efeb] text-sm focus:outline-none focus:ring-2 focus:ring-[#1c3d31]/25"
              />
            </div>

            {/* Type filter */}
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {[
                { key: "all", label: "Tất cả" },
                { key: "homestay", label: "Homestay" },
                { key: "attraction", label: "Tham quan" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilterType(t.key as "all" | "homestay" | "attraction")}
                  className={clsx(
                    "py-1.5 rounded-lg font-semibold transition-colors cursor-pointer",
                    filterType === t.key
                      ? "bg-[#1c3d31] text-white"
                      : "bg-[#f4efeb] text-[#2c2c2c] hover:bg-[#1c3d31]/10"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Zone chips */}
            <div className="flex flex-wrap gap-1.5">
              {ZONE_CHIPS.map((z) => (
                <button
                  key={z.label}
                  type="button"
                  onClick={() => {
                    setZoneCode(z.code);
                    setSelectedId(null);
                  }}
                  className={clsx(
                    "px-2.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer",
                    zoneCode === z.code
                      ? "bg-[#d4af37] text-[#122a21]"
                      : "bg-[#f4efeb] text-[#6b7280] hover:text-[#1c3d31]"
                  )}
                >
                  {z.label}
                </button>
              ))}
            </div>

            {/* Legend */}
            <div className="flex items-center gap-4 text-xs text-[#6b7280] pt-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#d4af37] inline-block" />
                Homestay
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#1c3d31] inline-block" />
                Điểm tham quan
              </span>
            </div>
          </div>

          {/* Scrollable List */}
          <div className="flex-1 overflow-y-auto divide-y divide-black/5">
            {markers.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedId(m.id)}
                className={clsx(
                  "w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-[#f4efeb]/70 transition-colors cursor-pointer",
                  selectedId === m.id && "bg-[#f4efeb] border-l-4 border-[#d4af37]"
                )}
              >
                <span
                  className={clsx(
                    "w-9 h-9 rounded-xl shrink-0 flex items-center justify-center text-xs font-bold mt-0.5",
                    m.type === "homestay"
                      ? "bg-[#d4af37] text-[#122a21]"
                      : "bg-[#1c3d31] text-white"
                  )}
                >
                  <MapPin className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[#1c3d31] truncate">
                      {m.title}
                    </span>
                    {m.rating ? (
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[#d4af37] shrink-0">
                        <Star className="w-3 h-3 fill-[#d4af37]" />
                        {m.rating.toFixed(1)}
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs text-[#6b7280] truncate">{m.subtitle}</div>
                  {m.priceText && (
                    <div className="text-xs font-bold text-[#1c3d31] mt-1">
                      {m.priceText}
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
        </aside>

        {/* Right Full-Height Map */}
        <div className="flex-1 relative">
          <LeafletMap
            markers={markers}
            center={mapCenter}
            zoom={zoneCode ? 12 : 10}
            selectedId={selectedId}
            onSelect={(item) => setSelectedId(item.id)}
            className="w-full h-full"
          />

          {/* Floating Bottom-Center Counter Pill */}
          <div className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 z-[400] px-4 py-1.5 rounded-full bg-white/95 backdrop-blur-md shadow-lg border border-black/10 text-xs font-semibold text-[#1c3d31]">
            <span className="text-[#d4af37] font-bold">{markers.length}</span> địa điểm trên bản đồ
          </div>

          {/* Floating Bottom-Right Preview Drawer Card */}
          {selectedItem && (
            <div className="absolute bottom-6 right-5 z-[400] w-[300px] sm:w-[330px] bg-white rounded-2xl shadow-2xl border border-black/10 overflow-hidden">
              <div className="relative h-36 bg-[#1c3d31]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    selectedItem.type === "attraction"
                      ? getAttractionImage(selectedItem.id, selectedItem.title)
                      : getHomestayImage(selectedItem.id)
                  }
                  alt={selectedItem.title}
                  onError={handleImageFallback}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Đóng thẻ"
                  className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-black cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <span className="absolute bottom-2.5 left-3 px-2.5 py-0.5 rounded-full bg-[#d4af37] text-[#122a21] text-xs font-bold uppercase">
                  {selectedItem.category || selectedItem.type}
                </span>
              </div>
              <div className="p-4 space-y-2">
                <h3 className="font-serif text-base font-bold text-[#1c3d31]">
                  {selectedItem.title}
                </h3>
                <p className="text-xs text-[#6b7280] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#1c3d31]" />
                  {selectedItem.subtitle}
                </p>
                {selectedItem.priceText && (
                  <p className="text-sm font-bold text-[#1c3d31]">{selectedItem.priceText}</p>
                )}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <a
                    href={buildGoogleMapsUrl(selectedItem.lat, selectedItem.lng)}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2 px-2.5 rounded-xl border border-[#1c3d31]/20 text-xs font-semibold text-[#1c3d31] hover:bg-[#f4efeb] inline-flex items-center justify-center gap-1"
                  >
                    <span>Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyTextToClipboard(
                        buildGoogleMapsUrl(selectedItem.lat, selectedItem.lng)
                      );
                      if (ok) {
                        setCopiedMapId(selectedItem.id);
                        setTimeout(() => setCopiedMapId(null), 2000);
                      }
                    }}
                    className="py-2 px-2.5 rounded-xl border border-[#1c3d31]/20 text-xs font-semibold text-[#1c3d31] hover:bg-[#f4efeb] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {copiedMapId === selectedItem.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Đã chép!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Chép link Map</span>
                      </>
                    )}
                  </button>
                </div>
                {selectedItem.href ? (
                  <Link
                    href={selectedItem.href}
                    className="mt-2 w-full ag-btn-forest py-2.5 text-xs flex items-center justify-center gap-1.5"
                  >
                    Xem phòng & Đặt ngay <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <Link
                    href="/homestays"
                    className="mt-2 w-full ag-btn-gold py-2 text-xs flex items-center justify-center gap-1.5"
                  >
                    Tìm Homestay gần điểm này <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
