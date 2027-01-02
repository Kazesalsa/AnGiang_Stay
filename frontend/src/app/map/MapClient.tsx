"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import clsx from "clsx";
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  Compass,
  ExternalLink,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Mountain,
  Search,
  Star,
  X,
  ZoomIn,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import type { MapMarkerItem } from "@/components/map/LeafletMap";
import { CopyButton } from "@/components/ui/CopyButton";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import { SafeImage } from "@/components/ui/SafeImage";
import { api } from "@/lib/api";
import { buildGoogleMapsUrl, formatVnd, haversineKm, ZONE_META } from "@/lib/format";
import { getAttractionImage, getHomestayAddress, getHomestayGallery } from "@/lib/media";
import type { Attraction, HomestaySummary, ZoneCode } from "@/types/api";

const LeafletMap = dynamic(
  () => import("@/components/map/LeafletMap").then((m) => m.LeafletMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[#e9e3dc] flex items-center justify-center text-sm text-[#1c3d31]">
        <Loader2 className="w-5 h-5 animate-spin mr-2" />
        Đang tải bản đồ An Giang...
      </div>
    ),
  },
);

type FilterType = "all" | "homestay" | "attraction";
type MapViewMode = "gps" | "3d";
const THATSON_3D_URL = "https://thatsonangiang.com/";
const ZONE_CHIPS: [ZoneCode | "", string][] = [
  ["", "Tất cả An Giang"],
  ["CHAU_DOC", "Châu Đốc"],
  ["TINH_BIEN", "Tịnh Biên"],
  ["TRI_TON", "Tri Tôn"],
  ["LONG_XUYEN", "Long Xuyên"],
];
const TYPE_FILTERS: [FilterType, string][] = [
  ["all", "Tất cả"],
  ["homestay", "Homestay"],
  ["attraction", "Tham quan"],
];
const LEGEND = [
  ["bg-[#d4af37]", "Homestay"],
  ["bg-[#1c3d31]", "Điểm tham quan"],
];
const ACTION_BTN =
  "py-2 px-2.5 rounded-xl border border-[#1c3d31]/20 text-xs font-semibold text-[#1c3d31] hover:bg-[#f4efeb] inline-flex items-center justify-center gap-1 cursor-pointer";

export function MapClient({
  initialHomestays = [],
  initialAttractions = [],
}: {
  initialHomestays?: HomestaySummary[];
  initialAttractions?: Attraction[];
}) {
  const [homestays, setHomestays] = useState<HomestaySummary[]>(initialHomestays);
  const [attractions, setAttractions] = useState<Attraction[]>(initialAttractions);
  const [viewMode, setViewMode] = useState<MapViewMode>("gps");
  const [zoneCode, setZoneCode] = useState<ZoneCode | "">("");
  const [filterType, setFilterType] = useState<FilterType>("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [focusUserTick, setFocusUserTick] = useState(0);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    if (initialHomestays.length > 0 && initialAttractions.length > 0) return;
    let active = true;
    Promise.allSettled([
      api.public.homestays({ page: 0, size: 100 }),
      api.public.attractions(),
    ]).then(([h, a]) => {
      if (!active) return;
      if (h.status === "fulfilled") setHomestays(h.value.content);
      if (a.status === "fulfilled") setAttractions(a.value);
    });
    return () => {
      active = false;
    };
  }, [initialHomestays.length, initialAttractions.length]);

  const handleLocateMe = useCallback(() => {
    setGeoError(null);
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setGeoError("Trình duyệt không hỗ trợ định vị GPS.");
      return;
    }
    if (!window.isSecureContext) {
      setGeoError(
        "Trình duyệt chỉ cho phép định vị GPS trên HTTPS hoặc localhost. Hãy mở bằng HTTPS hoặc localhost để dùng tính năng này.",
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setSelectedId(null);
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setFocusUserTick((t) => t + 1);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            "Bạn đã từ chối quyền truy cập vị trí. Hãy bật quyền Vị trí trong trình duyệt để định vị.",
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGeoError("Không xác định được vị trí hiện tại. Vui lòng thử lại sau.");
        } else {
          setGeoError("Hết thời gian chờ định vị GPS. Vui lòng thử lại.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }, []);

  const markers: MapMarkerItem[] = useMemo(() => {
    const kw = search.trim().toLowerCase();
    const match = (...fields: string[]) => !kw || fields.some((f) => f.toLowerCase().includes(kw));
    const list: MapMarkerItem[] = [];
    if (filterType !== "attraction") {
      for (const h of homestays) {
        const addr = getHomestayAddress(h, h.zoneName);
        if ((zoneCode && h.zoneCode !== zoneCode) || !match(h.name, h.zoneName, addr)) continue;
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
    if (filterType !== "homestay") {
      for (const a of attractions) {
        if ((zoneCode && a.zoneCode !== zoneCode) || !match(a.name, a.category)) continue;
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

  const selected = markers.find((m) => m.id === selectedId) || null;
  const selectedHomestay =
    selected?.type === "homestay"
      ? (homestays.find((h) => `hs-${h.id}` === selected.id) ?? null)
      : null;
  const selectedGallery = useMemo(() => {
    if (!selected) return [];
    if (selected.type === "homestay") {
      return getHomestayGallery(selectedHomestay ?? selected.id);
    }
    return [getAttractionImage(selected.id, selected.title)];
  }, [selected, selectedHomestay]);
  const selectedImage = selectedGallery[0] || "";
  const mapsUrl = selected ? buildGoogleMapsUrl(selected.lat, selected.lng, selected.title) : "";
  const distanceFromUserKm =
    selected && userLocation
      ? haversineKm(userLocation.lat, userLocation.lng, selected.lat, selected.lng)
      : null;

  useEffect(() => {
    setLightboxIndex(null);
  }, [selectedId]);

  if (viewMode === "3d") {
    return (
      <div className="min-h-screen flex flex-col bg-[#f4efeb]">
        <SiteHeader solid />
        <div className="pt-20 flex flex-col">
          <div className="bg-[#122a21] text-white border-b border-white/10 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-serif text-base sm:text-lg font-bold text-[#f0d870] inline-flex items-center gap-2">
                <Mountain className="w-4 h-4 shrink-0" />
                <span>Khám Phá Thất Sơn 3D</span>
              </h1>
              <div
                role="tablist"
                aria-label="Chế độ bản đồ"
                className="inline-flex items-center rounded-full bg-white/10 p-1 text-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  onClick={() => setViewMode("gps")}
                  className="px-3 py-1 rounded-full font-semibold text-white/85 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>Bản đồ GPS & Chỉ đường</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={true}
                  onClick={() => setViewMode("3d")}
                  className="px-3 py-1 rounded-full font-semibold bg-[#d4af37] text-[#122a21] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Thất Sơn 3D</span>
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="#thatson-3d-source"
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Thông tin nguồn</span>
                <ArrowDown className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <section
            aria-label="Bản đồ tương tác 3D Bảy Núi Thất Sơn An Giang"
            className="relative w-full h-[calc(100vh-132px)] min-h-[540px] bg-[#0d2019]"
          >
            <iframe
              src={THATSON_3D_URL}
              title="Bản đồ 3D Khám phá Bảy Núi Thất Sơn — An Giang"
              loading="lazy"
              allow="fullscreen; accelerometer; gyroscope; autoplay"
              allowFullScreen
              className="w-full h-full border-0 block"
            />
          </section>

          <section
            id="thatson-3d-source"
            className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-10 space-y-5"
          >
            <div className="bg-white rounded-2xl border border-black/5 shadow-sm p-6 sm:p-8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1c3d31]">
                  Trải Nghiệm Tương Tác 3D Bảy Ngọn Núi Thất Sơn
                </h2>
                <a
                  href={THATSON_3D_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={ACTION_BTN}
                >
                  <span>Mở thatsonangiang.com ở tab mới</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <p className="text-sm text-[#4b5563] leading-relaxed">
                Nội dung bản đồ 3D tương tác phía trên được nhúng trực tiếp từ website cộng đồng{" "}
                <a
                  href={THATSON_3D_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#1c3d31] underline hover:text-[#b88924]"
                >
                  thatsonangiang.com
                </a>{" "}
                nhằm giúp du khách hình dung trực quan toàn cảnh 7 ngọn núi nổi tiếng vùng Thất Sơn
                (Núi Cấm, Núi Cô Tô, Núi Dài, Dài Năm Giếng, Núi Két, Núi Tượng, Núi Nước) trước khi
                chọn nơi lưu trú.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setViewMode("gps")}
                  className="ag-btn-forest px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>Quay lại Bản đồ GPS & Chỉ đường</span>
                </button>
                <Link
                  href="/khu-vuc/tinh-bien"
                  className="px-4 py-2 rounded-full bg-[#f4efeb] hover:bg-[#d4af37] text-[#1c3d31] text-xs font-semibold transition-colors"
                >
                  Homestay Tịnh Biên (Núi Cấm, Trà Sư) →
                </Link>
                <Link
                  href="/khu-vuc/tri-ton"
                  className="px-4 py-2 rounded-full bg-[#f4efeb] hover:bg-[#d4af37] text-[#1c3d31] text-xs font-semibold transition-colors"
                >
                  Homestay Tri Tôn (Hồ Tà Pạ, Núi Cô Tô) →
                </Link>
                <Link
                  href="/khu-vuc/chau-doc"
                  className="px-4 py-2 rounded-full bg-[#f4efeb] hover:bg-[#d4af37] text-[#1c3d31] text-xs font-semibold transition-colors"
                >
                  Homestay Châu Đốc (Núi Sam) →
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-white">
      <SiteHeader solid />
      <div className="flex-1 pt-20 flex flex-col lg:flex-row overflow-hidden">
        <aside className="w-full lg:w-[360px] shrink-0 bg-white border-r border-black/10 flex flex-col h-[42vh] lg:h-full overflow-hidden">
          <div className="bg-[#1c3d31] text-white px-5 py-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h1 className="font-serif text-lg font-bold text-[#f0d870]">Bản Đồ Du Lịch An Giang</h1>
              <button
                type="button"
                onClick={handleLocateMe}
                disabled={locating}
                className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-[#d4af37] hover:text-[#122a21] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 shrink-0"
              >
                {locating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="w-3.5 h-3.5" />
                )}
                <span>Vị trí của tôi</span>
              </button>
            </div>
            <div
              role="tablist"
              aria-label="Chế độ bản đồ"
              className="grid grid-cols-2 gap-1 rounded-xl bg-black/25 p-1 text-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={true}
                onClick={() => setViewMode("gps")}
                className="py-1.5 px-2 rounded-lg font-semibold bg-[#d4af37] text-[#122a21] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MapIcon className="w-3.5 h-3.5 shrink-0" />
                <span>GPS & Chỉ đường</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={false}
                onClick={() => setViewMode("3d")}
                className="py-1.5 px-2 rounded-lg font-semibold text-white/90 hover:bg-white/10 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Mountain className="w-3.5 h-3.5 shrink-0" />
                <span>Thất Sơn 3D</span>
              </button>
            </div>
          </div>
          {geoError && (
            <div
              role="alert"
              className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-start justify-between gap-2"
            >
              <span className="flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                <span>{geoError}</span>
              </span>
              <button
                type="button"
                onClick={() => setGeoError(null)}
                aria-label="Đóng thông báo định vị"
                className="text-amber-800 hover:text-amber-950 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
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
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {TYPE_FILTERS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterType(key)}
                  className={clsx(
                    "py-1.5 rounded-lg font-semibold transition-colors cursor-pointer",
                    filterType === key
                      ? "bg-[#1c3d31] text-white"
                      : "bg-[#f4efeb] text-[#2c2c2c] hover:bg-[#1c3d31]/10",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ZONE_CHIPS.map(([code, label]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setZoneCode(code);
                    setSelectedId(null);
                  }}
                  className={clsx(
                    "px-2.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer",
                    zoneCode === code
                      ? "bg-[#d4af37] text-[#122a21]"
                      : "bg-[#f4efeb] text-[#6b7280] hover:text-[#1c3d31]",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6b7280] pt-1">
              {LEGEND.map(([color, text]) => (
                <span key={text} className="inline-flex items-center gap-1.5">
                  <span className={`w-3 h-3 rounded-full inline-block ${color}`} />
                  {text}
                </span>
              ))}
              {userLocation && (
                <span className="inline-flex items-center gap-1.5 text-blue-700 font-medium">
                  <span className="w-3 h-3 rounded-full inline-block bg-blue-600" />
                  Vị trí của bạn
                </span>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-black/5">
            {markers.map((m) => (
              <div
                key={m.id}
                className={clsx(
                  "flex items-center gap-2 pr-3 hover:bg-[#f4efeb]/70 transition-colors",
                  selectedId === m.id && "bg-[#f4efeb] border-l-4 border-[#d4af37]",
                )}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className="flex-1 min-w-0 text-left px-4 py-3 flex items-start gap-3 cursor-pointer"
                >
                  <span
                    className={clsx(
                      "w-9 h-9 rounded-xl shrink-0 flex items-center justify-center text-xs font-bold mt-0.5",
                      m.type === "homestay"
                        ? "bg-[#d4af37] text-[#122a21]"
                        : "bg-[#1c3d31] text-white",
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
                      <div className="text-xs font-bold text-[#1c3d31] mt-1">{m.priceText}</div>
                    )}
                  </div>
                </button>
                {m.href && (
                  <Link
                    href={m.href}
                    aria-label={`Xem chi tiết ${m.title}`}
                    title={`Xem chi tiết ${m.title}`}
                    className="shrink-0 p-2 rounded-lg text-[#1c3d31] hover:bg-[#1c3d31] hover:text-[#f0d870] transition-colors"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </aside>

        <div className="flex-1 relative isolate z-0">
          <LeafletMap
            markers={markers}
            center={zoneCode ? ZONE_META[zoneCode].center : [10.55, 105.12]}
            zoom={zoneCode ? 12 : 10}
            selectedId={selectedId}
            onSelect={(item) => setSelectedId(item.id)}
            userLocation={userLocation}
            focusUserTick={focusUserTick}
            className="w-full h-full"
          />
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            aria-label="Định vị vị trí của tôi"
            title="Vị trí của tôi"
            className="absolute top-3 right-3 z-[400] px-3 py-2 rounded-xl bg-white/95 hover:bg-[#1c3d31] text-[#1c3d31] hover:text-[#f0d870] shadow-lg border border-black/10 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LocateFixed className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">Vị trí của tôi</span>
          </button>
          <div
            className={clsx(
              "pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 z-[400] px-4 py-1.5 rounded-full bg-white/95 backdrop-blur-md shadow-lg border border-black/10 text-xs font-semibold text-[#1c3d31]",
              selected && "hidden sm:block",
            )}
          >
            <span className="text-[#d4af37] font-bold">{markers.length}</span> địa điểm trên bản đồ
          </div>
          {selected && (
            <div className="absolute inset-x-3 bottom-3 sm:left-auto sm:right-5 sm:bottom-6 z-[400] sm:w-[330px] max-h-[48vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-black/10">
              <div className="relative h-36 bg-[#1c3d31]">
                <button
                  type="button"
                  onClick={() => setLightboxIndex(0)}
                  aria-label={`Xem ảnh phóng to của ${selected.title}`}
                  className="group relative block w-full h-full overflow-hidden cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
                >
                  <SafeImage
                    src={selectedImage}
                    alt={selected.title}
                    sizes="330px"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/65 text-white text-[11px] font-semibold backdrop-blur-xs border border-white/15"
                  >
                    <ZoomIn className="w-3 h-3 text-[#f0d870]" />
                    <span>
                      {selectedGallery.length > 1 ? `${selectedGallery.length} ảnh` : "Phóng to"}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Đóng thẻ"
                  className="absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-black cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <span className="pointer-events-none absolute bottom-2.5 left-3 z-10 px-2.5 py-0.5 rounded-full bg-[#d4af37] text-[#122a21] text-xs font-bold uppercase">
                  {selected.category || selected.type}
                </span>
              </div>
              <div className="p-4 space-y-2">
                <h3 className="font-serif text-base font-bold text-[#1c3d31]">{selected.title}</h3>
                <p className="text-xs text-[#6b7280] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#1c3d31] shrink-0" />
                  <span>{selected.subtitle}</span>
                </p>
                {distanceFromUserKm != null && (
                  <p className="text-xs font-semibold text-blue-700 flex items-center gap-1">
                    <LocateFixed className="w-3.5 h-3.5 shrink-0" />
                    Cách vị trí của bạn khoảng{" "}
                    {distanceFromUserKm < 1
                      ? `${Math.round(distanceFromUserKm * 1000)} m`
                      : `${distanceFromUserKm.toFixed(1)} km`}
                  </p>
                )}
                {selected.priceText && (
                  <p className="text-sm font-bold text-[#1c3d31]">{selected.priceText}</p>
                )}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={ACTION_BTN}
                  >
                    <span>Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <CopyButton
                    key={selected.id}
                    text={mapsUrl}
                    label="Chép link Map"
                    doneLabel="Đã chép!"
                    className={ACTION_BTN}
                  />
                </div>
                <Link
                  href={selected.href || "/homestays"}
                  className={`mt-2 w-full py-2.5 text-xs flex items-center justify-center gap-1.5 ${selected.href ? "ag-btn-forest" : "ag-btn-gold"}`}
                >
                  {selected.href ? "Xem phòng & Đặt ngay" : "Tìm Homestay gần điểm này"}{" "}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
      <ImageLightbox
        images={selectedGallery}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
        title={selected?.title}
      />
    </div>
  );
}
