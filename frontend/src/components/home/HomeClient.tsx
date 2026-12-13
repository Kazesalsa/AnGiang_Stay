"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { HomestayCard } from "@/components/homestay/HomestayCard";
import { LeafletMap, type MapMarkerItem } from "@/components/map/LeafletMap";
import { Reveal } from "@/components/ui/Reveal";
import { api } from "@/lib/api";
import {
  FALLBACK_ATTRACTIONS,
  FALLBACK_BLOGS,
  FALLBACK_EXPERIENCES,
  FALLBACK_HOMESTAYS,
  FALLBACK_VOUCHERS,
} from "@/lib/fallback-data";
import { addDays, formatVnd, toIsoDate, ZONE_META } from "@/lib/format";
import {
  GALLERY_STRIP_IMAGES,
  getBlogImage,
  getExperienceImage,
  HERO_SLIDES,
  ZONE_IMAGES,
} from "@/lib/media";
import { trackEvent } from "@/lib/tracking";
import type {
  Attraction,
  BlogPost,
  Experience,
  HomestaySummary,
  Voucher,
  ZoneCode,
} from "@/types/api";

const ZONE_ORDER: ZoneCode[] = ["CHAU_DOC", "TINH_BIEN", "TRI_TON", "LONG_XUYEN"];

export function HomeClient() {
  const router = useRouter();
  const [slideIdx, setSlideIdx] = useState(0);
  const [textVisible, setTextVisible] = useState(true);

  // Dữ liệu thực từ Backend (tự dùng fallback sạch nếu Backend chưa khởi động)
  const [homestays, setHomestays] = useState<HomestaySummary[]>(FALLBACK_HOMESTAYS);
  const [attractions, setAttractions] = useState<Attraction[]>(FALLBACK_ATTRACTIONS);
  const [experiences, setExperiences] = useState<Experience[]>(FALLBACK_EXPERIENCES);
  const [vouchers, setVouchers] = useState<Voucher[]>(FALLBACK_VOUCHERS);
  const [blogs, setBlogs] = useState<BlogPost[]>(FALLBACK_BLOGS);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Thanh tìm kiếm Hero
  const todayIso = useMemo(() => toIsoDate(new Date()), []);
  const [zoneCode, setZoneCode] = useState<string>("");
  const [checkIn, setCheckIn] = useState<string>(addDays(todayIso, 1));
  const [checkOut, setCheckOut] = useState<string>(addDays(todayIso, 3));
  const [guests, setGuests] = useState<number>(2);

  // Load dữ liệu thật từ Backend Spring Boot
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      api.public.homestays({ page: 0, size: 6 }),
      api.public.attractions(),
      api.public.experiences(),
      api.public.vouchers(),
      api.public.blogs({ page: 0, size: 3 }),
    ]).then(([hRes, aRes, eRes, vRes, bRes]) => {
      if (!active) return;
      if (hRes.status === "fulfilled" && hRes.value.content.length > 0) {
        setHomestays(hRes.value.content);
      }
      if (aRes.status === "fulfilled" && aRes.value.length > 0) {
        setAttractions(aRes.value);
      }
      if (eRes.status === "fulfilled" && eRes.value.length > 0) {
        setExperiences(eRes.value.slice(0, 6));
      }
      if (vRes.status === "fulfilled" && vRes.value.length > 0) {
        setVouchers(vRes.value.slice(0, 3));
      }
      if (bRes.status === "fulfilled" && bRes.value.content.length > 0) {
        setBlogs(bRes.value.content);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-play Hero Slider 6s/slide với hiệu ứng chuyển chữ mượt
  useEffect(() => {
    const timer = setInterval(() => {
      setTextVisible(false);
      setTimeout(() => {
        setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
        setTextVisible(true);
      }, 220);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  const goSlide = (next: number) => {
    setTextVisible(false);
    setTimeout(() => {
      setSlideIdx((next + HERO_SLIDES.length) % HERO_SLIDES.length);
      setTextVisible(true);
    }, 180);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (zoneCode) params.set("zoneCode", zoneCode);
    if (checkIn) params.set("checkIn", checkIn);
    if (checkOut) params.set("checkOut", checkOut);
    if (guests) params.set("guests", String(guests));
    router.push(`/homestays?${params.toString()}`);
  };

  const handleCopyVoucher = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCode(code);
    trackEvent("voucher_copy", { voucherCode: code });
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const mapMarkers: MapMarkerItem[] = useMemo(() => {
    const hs: MapMarkerItem[] = homestays.map((h) => ({
      id: `hs-${h.id}`,
      lat: Number(h.lat),
      lng: Number(h.lng),
      title: h.name,
      subtitle: h.zoneName,
      type: "homestay",
      href: `/homestays/${h.slug}`,
      priceText: `${formatVnd(h.minBasePrice)} / đêm`,
      rating: Number(h.avgRating),
    }));
    const at: MapMarkerItem[] = attractions.slice(0, 12).map((a) => ({
      id: `at-${a.id}`,
      lat: Number(a.lat),
      lng: Number(a.lng),
      title: a.name,
      subtitle: a.zoneName,
      category: a.category,
      type: "attraction",
    }));
    return [...hs, ...at];
  }, [homestays, attractions]);

  const currentSlide = HERO_SLIDES[slideIdx];

  return (
    <>
      <SiteHeader />

      {/* ===== HERO FULL-BLEED + SEARCH BAR ===== */}
      <section className="relative min-h-[92vh] flex flex-col justify-center overflow-hidden bg-[#122a21] pt-24 pb-16">
        {/* Stacked Crossfade Background Slides */}
        {HERO_SLIDES.map((slide, idx) => (
          <div
            key={slide.eyebrow}
            aria-hidden={idx !== slideIdx}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              idx === slideIdx ? "opacity-100" : "opacity-0"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={slide.image}
              alt={slide.titleGold}
              className="w-full h-full object-cover scale-[1.02]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#122a21]/75 via-[#122a21]/55 to-[#122a21]/90" />
          </div>
        ))}

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full text-center">
          <div
            className={`transition-all duration-400 ease-out ${
              textVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
            }`}
          >
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#d4af37]/20 border border-[#f0d870]/40 text-[#f0d870] text-xs font-semibold tracking-[0.18em] uppercase backdrop-blur-sm mb-5">
              <Compass className="w-3.5 h-3.5" />
              {currentSlide.eyebrow}
            </span>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight max-w-4xl mx-auto">
              {currentSlide.titleTop}
              <span className="block italic text-[#f0d870] mt-1">
                {currentSlide.titleGold}
              </span>
            </h1>

            <p className="mt-5 text-white/85 text-sm sm:text-base lg:text-lg max-w-2xl mx-auto leading-relaxed">
              {currentSlide.subtitle}
            </p>
          </div>

          {/* Search Bar Đặt Phòng */}
          <form
            onSubmit={handleSearch}
            className="mt-8 max-w-5xl mx-auto bg-white/95 backdrop-blur-md rounded-2xl lg:rounded-full p-3 sm:p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.3)] border border-white/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 text-left"
          >
            <div className="lg:col-span-3 px-3 py-1.5 lg:border-r border-black/10">
              <label className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#6b7280]">
                <MapPin className="w-3.5 h-3.5 text-[#1c3d31]" /> Phân khu
              </label>
              <select
                value={zoneCode}
                onChange={(e) => setZoneCode(e.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-[#1c3d31] mt-0.5 focus:outline-none"
              >
                <option value="">Tất cả 04 phân khu</option>
                {ZONE_ORDER.map((z) => (
                  <option key={z} value={z}>
                    {ZONE_META[z].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3 px-3 py-1.5 lg:border-r border-black/10">
              <label className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#6b7280]">
                <Calendar className="w-3.5 h-3.5 text-[#1c3d31]" /> Nhận phòng
              </label>
              <input
                type="date"
                min={todayIso}
                value={checkIn}
                onChange={(e) => {
                  const nextIn = e.target.value;
                  setCheckIn(nextIn);
                  if (nextIn >= checkOut) setCheckOut(addDays(nextIn, 1));
                }}
                className="w-full bg-transparent text-sm font-semibold text-[#1c3d31] mt-0.5 focus:outline-none"
              />
            </div>

            <div className="lg:col-span-3 px-3 py-1.5 lg:border-r border-black/10">
              <label className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#6b7280]">
                <Calendar className="w-3.5 h-3.5 text-[#1c3d31]" /> Trả phòng
              </label>
              <input
                type="date"
                min={addDays(checkIn, 1)}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-[#1c3d31] mt-0.5 focus:outline-none"
              />
            </div>

            <div className="lg:col-span-1 px-3 py-1.5">
              <label className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#6b7280]">
                <Users className="w-3.5 h-3.5 text-[#1c3d31]" /> Khách
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={guests}
                onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                className="w-full bg-transparent text-sm font-semibold text-[#1c3d31] mt-0.5 focus:outline-none"
              />
            </div>

            <div className="lg:col-span-2 flex items-center">
              <button
                type="submit"
                className="w-full h-full min-h-[46px] ag-btn-gold px-5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                Tìm phòng
              </button>
            </div>
          </form>

          {/* Metrics Row + Slider Controls */}
          <div className="mt-10 flex flex-col md:flex-row items-center justify-between gap-6 max-w-4xl mx-auto">
            <div className="grid grid-cols-4 gap-4 sm:gap-8 text-center">
              {[
                { val: "15", label: "Homestay" },
                { val: "40", label: "Phòng vật lý" },
                { val: "15", label: "Trải nghiệm" },
                { val: "04", label: "Phân khu" },
              ].map((m, idx) => (
                <div
                  key={m.label}
                  className={idx > 0 ? "border-l border-white/20 pl-4 sm:pl-8" : ""}
                >
                  <div className="font-serif text-2xl sm:text-3xl font-bold text-[#f0d870]">
                    {m.val}
                  </div>
                  <div className="text-[11px] sm:text-xs text-white/75 mt-0.5">
                    {m.label}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {HERO_SLIDES.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => goSlide(idx)}
                  className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                    idx === slideIdx ? "w-7 bg-[#d4af37]" : "w-2 bg-white/40 hover:bg-white/70"
                  }`}
                />
              ))}
              <button
                type="button"
                aria-label="Slide trước"
                onClick={() => goSlide(slideIdx - 1)}
                className="ml-2 w-9 h-9 rounded-full border border-white/30 text-white hover:bg-[#d4af37] hover:text-[#122a21] hover:border-[#d4af37] flex items-center justify-center transition-all cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Slide sau"
                onClick={() => goSlide(slideIdx + 1)}
                className="w-9 h-9 rounded-full border border-white/30 text-white hover:bg-[#d4af37] hover:text-[#122a21] hover:border-[#d4af37] flex items-center justify-center transition-all cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ===== BAND 1: 04 PHÂN KHU AN GIANG (WHITE) ===== */}
      <section className="bg-white py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center max-w-2xl mx-auto mb-12">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#f4efeb] text-[#1c3d31] text-xs font-bold tracking-[0.16em] uppercase mb-3">
              Khám phá theo địa bàn
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1c3d31]">
              04 Phân Khu Du Lịch An Giang
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#6b7280]">
              Mỗi phân khu mang một bản sắc riêng — từ hành hương Núi Sam, rừng tràm Trà Sư đến cánh đồng thốt nốt Tri Tôn và chợ nổi Long Xuyên.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {ZONE_ORDER.map((code, idx) => {
              const meta = ZONE_META[code];
              return (
                <Reveal key={code} index={idx}>
                  <Link
                    href={`/homestays?zoneCode=${code}`}
                    className="group relative block aspect-[3/4] rounded-[20px] overflow-hidden shadow-[0_8px_28px_rgba(18,42,33,0.12)]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ZONE_IMAGES[code]}
                      alt={meta.label}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#122a21]/90 via-[#122a21]/25 to-transparent" />
                    <div className="absolute top-4 left-4">
                      <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[#f0d870] text-[11px] font-semibold">
                        {meta.shortName}
                      </span>
                    </div>
                    <div className="absolute bottom-0 inset-x-0 p-5 text-white">
                      <h3 className="font-serif text-xl font-bold group-hover:text-[#f0d870] transition-colors">
                        {meta.label}
                      </h3>
                      <p className="text-xs text-white/80 mt-1.5 line-clamp-2">
                        {meta.tagline}
                      </p>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#f0d870]">
                        Xem homestay <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===== BAND 2: HOMESTAY NỔI BẬT (WARM SAND) ===== */}
      <section className="bg-[#f4efeb] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <Reveal>
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#1c3d31]/10 text-[#1c3d31] text-xs font-bold tracking-[0.16em] uppercase mb-3">
                Được chọn lọc
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1c3d31]">
                Homestay Nổi Bật Tại An Giang
              </h2>
            </Reveal>
            <Link
              href="/homestays"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1c3d31] hover:text-[#d4af37] transition-colors"
            >
              Xem tất cả Homestay <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {homestays.slice(0, 6).map((h, idx) => (
              <Reveal key={h.id} index={idx}>
                <HomestayCard homestay={h} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== BAND 3: BẢN ĐỒ TƯƠNG TÁC (DEEP FOREST GREEN) ===== */}
      <section className="bg-[#1c3d31] py-16 sm:py-20 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center max-w-2xl mx-auto mb-10">
            <span className="inline-block px-3.5 py-1 rounded-full bg-white/10 text-[#f0d870] text-xs font-bold tracking-[0.16em] uppercase mb-3">
              Bản đồ GPS OpenStreetMap
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white">
              Bản Đồ Homestay & Điểm Tham Quan Lân Cận
            </h2>
            <p className="mt-3 text-sm sm:text-base text-white/80">
              Tra cứu nhanh khoảng cách từ nơi lưu trú đến Miếu Bà Chúa Xứ, Rừng Tràm Trà Sư, Hồ Tà Pạ và 12 danh thắng An Giang.
            </p>
            <div className="mt-6">
              <Link
                href="/map"
                className="ag-btn-gold px-6 py-3 text-sm inline-flex items-center gap-2"
              >
                Mở Bản Đồ Toàn Màn Hình <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </Reveal>

          <div className="rounded-2xl overflow-hidden border-2 border-white/15 shadow-2xl">
            <LeafletMap markers={mapMarkers} className="w-full h-[420px]" />
          </div>
        </div>
      </section>

      {/* ===== BAND 4: GALLERY STRIP MARQUEE (DEEPEST GREEN) ===== */}
      <section className="bg-[#122a21] py-10 overflow-hidden border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 mb-5 flex items-center justify-between">
          <span className="text-xs uppercase tracking-[0.2em] text-[#f0d870] font-semibold">
            An Giang Qua Ống Kính
          </span>
          <span className="text-xs text-white/60">
            Rừng tràm • Đồng thốt nốt • Sông Hậu
          </span>
        </div>
        <div className="ag-marquee-track gap-4 px-2">
          {[...GALLERY_STRIP_IMAGES, ...GALLERY_STRIP_IMAGES].map((img, i) => (
            <div
              key={`${img.alt}-${i}`}
              className="w-56 h-40 rounded-2xl overflow-hidden shrink-0 border border-white/10"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.src}
                alt={img.alt}
                loading="lazy"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
              />
            </div>
          ))}
        </div>
      </section>

      {/* ===== BAND 5: TRẢI NGHIỆM BẢN ĐỊA & VOUCHER (WARM SAND) ===== */}
      <section className="bg-[#f4efeb] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          {/* Experiences */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <Reveal>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#d4af37]/20 text-[#1c3d31] text-xs font-bold tracking-[0.14em] uppercase mb-3">
                  <Sparkles className="w-3.5 h-3.5 text-[#d4af37]" />
                  Đặt kèm homestay
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1c3d31]">
                  Trải Nghiệm Du Lịch Bản Địa
                </h2>
              </Reveal>
              <Link
                href="/experiences"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1c3d31] hover:text-[#d4af37]"
              >
                Xem tất cả trải nghiệm <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {experiences.slice(0, 3).map((exp, idx) => (
                <Reveal key={exp.id} index={idx}>
                  <div className="ag-card overflow-hidden flex flex-col h-full group">
                    <div className="aspect-[16/10] overflow-hidden relative bg-[#1c3d31]/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getExperienceImage(exp.id)}
                        alt={exp.name}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#122a21]/85 text-[#f0d870] text-xs font-semibold">
                        {ZONE_META[exp.zoneCode]?.shortName || exp.zoneName}
                      </span>
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <span className="text-xs text-[#6b7280] mb-1">
                        Đối tác: {exp.partnerName}
                      </span>
                      <h3 className="font-serif text-lg font-bold text-[#1c3d31] mb-3">
                        {exp.name}
                      </h3>
                      <div className="mt-auto pt-3 border-t border-black/5 flex items-center justify-between">
                        <span className="font-bold text-[#1c3d31]">
                          {formatVnd(exp.price)}
                          <span className="text-xs font-normal text-[#6b7280]"> / khách</span>
                        </span>
                        <Link
                          href={`/homestays?zoneCode=${exp.zoneCode}`}
                          className="text-xs font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                        >
                          Đặt kèm phòng →
                        </Link>
                      </div>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>

          {/* Active Vouchers */}
          {vouchers.length > 0 && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#1c3d31]/10 shadow-sm">
              <div className="flex items-center gap-2 mb-5">
                <Tag className="w-5 h-5 text-[#d4af37]" />
                <h3 className="font-serif text-2xl font-bold text-[#1c3d31]">
                  Mã Ưu Đãi Đang Mở
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {vouchers.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-2xl border border-dashed border-[#d4af37] bg-[#f4efeb]/60 p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-mono font-bold text-base text-[#1c3d31]">
                        {v.code}
                      </div>
                      <div className="text-xs font-semibold text-[#d4af37] mt-0.5">
                        Giảm{" "}
                        {v.discountType === "PERCENT"
                          ? `${v.discountValue}%`
                          : formatVnd(v.discountValue)}
                      </div>
                      <div className="text-[11px] text-[#6b7280] mt-1">
                        Đơn từ {formatVnd(v.minOrder)} • Còn {v.remainingQuota} lượt
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyVoucher(v.code)}
                      className="px-3.5 py-2 rounded-full bg-[#1c3d31] text-white text-xs font-semibold hover:bg-[#122a21] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {copiedCode === v.code ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#f0d870]" />
                          Đã chép
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Lưu mã
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ===== BAND 6: CẨM NANG DU LỊCH SEO (WHITE) ===== */}
      <section className="bg-white py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <Reveal>
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#f4efeb] text-[#1c3d31] text-xs font-bold tracking-[0.16em] uppercase mb-3">
                Cẩm nang chuẩn SEO
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1c3d31]">
                Kinh Nghiệm Du Lịch An Giang Mới Nhất
              </h2>
            </Reveal>
            <Link
              href="/blog"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1c3d31] hover:text-[#d4af37]"
            >
              Xem tất cả bài viết <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {blogs.slice(0, 3).map((post, idx) => (
              <Reveal key={post.id} index={idx}>
                <article className="ag-card overflow-hidden flex flex-col h-full group">
                  <Link
                    href={`/blog/${post.slug}`}
                    className="block aspect-[16/10] overflow-hidden relative bg-[#f4efeb]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getBlogImage(post.slug)}
                      alt={post.title}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-[#122a21]/80 text-white text-[11px] font-medium backdrop-blur-sm">
                      {post.viewCount.toLocaleString("vi-VN")} lượt đọc
                    </span>
                  </Link>
                  <div className="p-5 flex-1 flex flex-col">
                    <Link href={`/blog/${post.slug}`}>
                      <h3 className="font-serif text-lg font-bold text-[#1c3d31] group-hover:text-[#d4af37] transition-colors line-clamp-2 mb-2">
                        {post.title}
                      </h3>
                    </Link>
                    <p className="text-xs text-[#6b7280] line-clamp-3 mb-4 leading-relaxed">
                      {post.metaDesc}
                    </p>
                    <Link
                      href={`/blog/${post.slug}`}
                      className="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                    >
                      Đọc tiếp <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== BAND 7: HOST PARTNER CTA (DEEP FOREST GREEN) ===== */}
      <section className="bg-[#1c3d31] py-16 sm:py-20 text-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <Reveal className="lg:col-span-7 space-y-5">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#d4af37]/20 border border-[#f0d870]/40 text-[#f0d870] text-xs font-bold tracking-[0.16em] uppercase">
              Dành cho Chủ Homestay An Giang
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white">
              Đưa Homestay Của Bạn Lên Bản Đồ AnGiangStay
            </h2>
            <p className="text-white/80 text-sm sm:text-base leading-relaxed">
              Tự chủ vận hành lịch phòng chống trùng lịch, check-in/check-out qua mã QR và nhận đối soát doanh thu Escrow minh bạch 85% ngay sau khi khách trả phòng.
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-white/90 pt-1">
              {[
                "Quản lý lịch phòng & khóa ngày linh hoạt",
                "Thanh toán PayOS VietQR tự động đối soát",
                "Định giá tự động cuối tuần & mùa lễ Vía Bà",
                "Gắn thẻ gợi ý trực tiếp trong Blog SEO",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#f0d870] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="pt-3 flex flex-wrap gap-3">
              <Link href="/register?role=HOST" className="ag-btn-gold px-6 py-3 text-sm">
                Đăng ký làm Chủ Homestay
              </Link>
              <Link
                href="/host"
                className="px-6 py-3 rounded-full border border-white/40 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Vào Portal Host
              </Link>
            </div>
          </Reveal>

          {/* Decorative Pulsing Map Radar */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="relative w-72 h-72 rounded-full border border-white/15 flex items-center justify-center bg-[#122a21]/60">
              <div className="w-48 h-48 rounded-full border border-white/15 flex items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-[#d4af37] text-[#122a21] flex items-center justify-center font-bold shadow-xl ag-pin-pulse">
                  <MapPin className="w-7 h-7" />
                </div>
              </div>
              <span className="absolute top-6 left-10 px-3 py-1 rounded-full bg-white text-[#1c3d31] text-xs font-bold shadow-md">
                Châu Đốc
              </span>
              <span className="absolute top-12 right-4 px-3 py-1 rounded-full bg-white text-[#1c3d31] text-xs font-bold shadow-md">
                Tịnh Biên
              </span>
              <span className="absolute bottom-10 left-4 px-3 py-1 rounded-full bg-white text-[#1c3d31] text-xs font-bold shadow-md">
                Tri Tôn
              </span>
              <span className="absolute bottom-6 right-10 px-3 py-1 rounded-full bg-white text-[#1c3d31] text-xs font-bold shadow-md">
                Long Xuyên
              </span>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
