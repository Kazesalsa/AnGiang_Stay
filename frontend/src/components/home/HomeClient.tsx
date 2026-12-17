"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Film,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
  Sunrise,
  Tag,
  Users,
  X,
  ZoomIn,
} from "lucide-react";
import { ThatSonIntroOverlay } from "@/components/home/ThatSonIntroOverlay";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { HomestayCard } from "@/components/homestay/HomestayCard";
import { LeafletMap, type MapMarkerItem } from "@/components/map/LeafletMap";
import { DateFieldVi } from "@/components/ui/DateFieldVi";
import { Reveal } from "@/components/ui/Reveal";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { addDays, copyTextToClipboard, formatVnd, toIsoDate, ZONE_META } from "@/lib/format";
import {
  GALLERY_STRIP_IMAGES,
  getBlogImage,
  getExperienceImage,
  getHomestayAddress,
  getHomestayImage,
  handleImageFallback,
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
  const { user } = useAuth();
  const [slideIdx, setSlideIdx] = useState(0);
  const [textVisible, setTextVisible] = useState(true);

  const [homestays, setHomestays] = useState<HomestaySummary[]>([]);
  const [attractions, setAttractions] = useState<Attraction[]>([]);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [showIntro, setShowIntro] = useState<boolean>(false);

  useEffect(() => {
    try {
      if (!window.sessionStorage.getItem("thatson_intro_seen_v1")) {
        window.sessionStorage.setItem("thatson_intro_seen_v1", "1");
        setShowIntro(true);
      }
    } catch {
      // sessionStorage unavailable (e.g. strict privacy mode)
    }
  }, []);

  const todayIso = useMemo(() => toIsoDate(new Date()), []);
  const defaultCheckIn = useMemo(() => addDays(todayIso, 1), [todayIso]);
  const defaultCheckOut = useMemo(() => addDays(todayIso, 3), [todayIso]);

  const [zoneCode, setZoneCode] = useState<string>("");
  const [checkIn, setCheckIn] = useState<string>(defaultCheckIn);
  const [checkOut, setCheckOut] = useState<string>(defaultCheckOut);
  const [guests, setGuests] = useState<number>(2);

  const isHeroDirty =
    zoneCode !== "" ||
    checkIn !== defaultCheckIn ||
    checkOut !== defaultCheckOut ||
    guests !== 2;

  const resetHeroSearch = () => {
    setZoneCode("");
    setCheckIn(defaultCheckIn);
    setCheckOut(defaultCheckOut);
    setGuests(2);
  };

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
      if (hRes.status === "fulfilled") {
        setHomestays(hRes.value.content);
      }
      if (aRes.status === "fulfilled") {
        setAttractions(aRes.value);
      }
      if (eRes.status === "fulfilled") {
        setExperiences(eRes.value.slice(0, 6));
      }
      if (vRes.status === "fulfilled") {
        setVouchers(vRes.value.slice(0, 3));
      }
      if (bRes.status === "fulfilled") {
        setBlogs(bRes.value.content);
      }
    });
    return () => {
      active = false;
    };
  }, []);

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

  useEffect(() => {
    if (lightboxIdx === null) return;
    const total = GALLERY_STRIP_IMAGES.length;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIdx(null);
      } else if (e.key === "ArrowLeft") {
        setLightboxIdx((prev) => (prev === null ? null : (prev - 1 + total) % total));
      } else if (e.key === "ArrowRight") {
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % total));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIdx]);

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

  const handleCopyVoucher = async (code: string) => {
    await copyTextToClipboard(code);
    try {
      window.sessionStorage.setItem("ag_saved_voucher", code);
    } catch {
      // ignore
    }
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
      subtitle: getHomestayAddress(h.id, h.zoneName),
      type: "homestay",
      href: `/homestays/${h.slug}`,
      priceText: `${formatVnd(h.minBasePrice)} / đêm`,
      rating: h.reviewCount > 0 ? Number(h.avgRating) : undefined,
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
  const activeLightboxFrame =
    lightboxIdx !== null ? GALLERY_STRIP_IMAGES[lightboxIdx] : null;
  const hostLoginHref =
    user && (user.role === "HOST" || user.role === "ADMIN")
      ? "/host"
      : "/login?redirect=%2Fhost";

  return (
    <>
      <ThatSonIntroOverlay open={showIntro} onFinish={() => setShowIntro(false)} />
      <SiteHeader />

      {/* ===== HERO FULL-BLEED + SEARCH BAR ===== */}
      <section className="relative min-h-[86vh] flex flex-col justify-center overflow-hidden bg-[#122a21] pt-24 pb-14">
        {HERO_SLIDES.map((slide, idx) => (
          <div
            key={slide.titleGold}
            aria-hidden={idx !== slideIdx}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              idx === slideIdx ? "opacity-100" : "opacity-0"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={slide.image}
              alt={slide.titleGold}
              onError={handleImageFallback}
              className="w-full h-full object-cover scale-[1.02]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#122a21]/80 via-[#122a21]/60 to-[#122a21]/92" />
          </div>
        ))}

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full text-center">
          <div
            className={`transition-all duration-400 ease-out ${
              textVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
            }`}
          >
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight max-w-4xl mx-auto">
              {currentSlide.titleTop}
              <span className="block italic text-[#f0d870] mt-1">
                {currentSlide.titleGold}
              </span>
            </h1>

            <p className="mt-4 text-white/85 text-sm sm:text-base lg:text-lg max-w-2xl mx-auto leading-relaxed">
              {currentSlide.subtitle}
            </p>
          </div>

          {/* Search Bar Đặt Phòng chuẩn dd/mm/yyyy + nhãn rõ ràng (#18) */}
          <form
            onSubmit={handleSearch}
            className="mt-8 max-w-5xl mx-auto bg-white/95 backdrop-blur-md rounded-2xl lg:rounded-full p-3 sm:p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.3)] border border-white/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 text-left"
          >
            <div className="lg:col-span-3 px-3 py-1.5 lg:border-r border-black/10">
              <label
                htmlFor="hero-zone"
                className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#6b7280]"
              >
                <MapPin className="w-3.5 h-3.5 text-[#1c3d31]" /> Khu vực
              </label>
              <select
                id="hero-zone"
                value={zoneCode}
                onChange={(e) => setZoneCode(e.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-[#1c3d31] mt-0.5 focus:outline-none"
              >
                <option value="">Tất cả An Giang</option>
                {ZONE_ORDER.map((z) => (
                  <option key={z} value={z}>
                    {ZONE_META[z].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3 px-3 py-1.5 lg:border-r border-black/10">
              <DateFieldVi
                id="hero-checkin"
                label="Nhận phòng"
                variant="hero"
                min={todayIso}
                value={checkIn}
                onChange={(nextIn) => {
                  if (!nextIn) return;
                  const safeIn = nextIn < todayIso ? todayIso : nextIn;
                  setCheckIn(safeIn);
                  if (safeIn >= checkOut) setCheckOut(addDays(safeIn, 1));
                }}
              />
            </div>

            <div className="lg:col-span-3 px-3 py-1.5 lg:border-r border-black/10">
              <DateFieldVi
                id="hero-checkout"
                label="Trả phòng"
                variant="hero"
                min={addDays(checkIn || todayIso, 1)}
                value={checkOut}
                onChange={(nextOut) => {
                  if (!nextOut) return;
                  const minOut = addDays(checkIn || todayIso, 1);
                  setCheckOut(nextOut < minOut ? minOut : nextOut);
                }}
              />
            </div>

            <div className="lg:col-span-1 px-3 py-1.5">
              <label
                htmlFor="hero-guests"
                className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#6b7280]"
              >
                <Users className="w-3.5 h-3.5 text-[#1c3d31]" /> Khách
              </label>
              <input
                id="hero-guests"
                type="number"
                min={1}
                max={12}
                value={guests}
                onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                className="w-full bg-transparent text-sm font-semibold text-[#1c3d31] mt-0.5 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-2 flex items-center gap-1.5">
              {isHeroDirty && (
                <button
                  type="button"
                  onClick={resetHeroSearch}
                  title="Xóa lọc về mặc định"
                  aria-label="Xóa lọc"
                  className="h-[46px] w-[46px] shrink-0 rounded-full border border-black/15 text-[#1c3d31] hover:bg-[#f4efeb] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                className="w-full h-full min-h-[46px] ag-btn-gold px-5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                Tìm phòng
              </button>
            </div>
          </form>

          {/* Slider Controls */}
          <div className="mt-8 flex items-center justify-center gap-2">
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
            <button
              type="button"
              id="thatson-intro-replay"
              onClick={() => setShowIntro(true)}
              className="ml-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-white/30 bg-white/10 hover:bg-[#d4af37] text-white hover:text-[#122a21] hover:border-[#d4af37] backdrop-blur-sm text-xs font-semibold transition-colors cursor-pointer"
            >
              <Sunrise className="w-3.5 h-3.5" />
              <span>Xem mở màn</span>
            </button>
          </div>
        </div>
      </section>

      {/* ===== BAND 1: 04 PHÂN KHU AN GIANG (WHITE) ===== */}
      <section className="bg-white py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1c3d31]">
              04 Phân Khu Du Lịch An Giang
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#6b7280]">
              Từ hành hương Núi Sam, rừng tràm Trà Sư đến cánh đồng thốt nốt Tri Tôn và chợ nổi Long Xuyên.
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
                      onError={handleImageFallback}
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#122a21]/90 via-[#122a21]/25 to-transparent" />
                    <div className="absolute top-4 left-4">
                      <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[#f0d870] text-xs font-semibold">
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
      {homestays.length > 0 && (
        <section className="bg-[#f4efeb] py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <Reveal>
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
      )}

      {/* ===== BAND 3: BẢN ĐỒ TƯƠNG TÁC (DEEP FOREST GREEN) ===== */}
      <section className="bg-[#1c3d31] py-16 sm:py-20 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white">
              Bản Đồ Homestay & Điểm Tham Quan Lân Cận
            </h2>
            <p className="mt-3 text-sm sm:text-base text-white/80">
              Tra cứu vị trí homestay và khoảng cách đến Miếu Bà Chúa Xứ, Rừng Tràm Trà Sư, Hồ Tà Pạ.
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

      {/* ===== BAND 4: CUỘN PHIM 35MM "AN GIANG QUA ỐNG KÍNH" + LIGHTBOX (#22) ===== */}
      <section className="bg-[#1b1410] py-8 overflow-hidden border-y border-[#3b2c22] text-[#f4efeb]">
        <div className="max-w-7xl mx-auto px-4 mb-4 flex items-center gap-2">
          <Film className="w-4 h-4 text-[#f0d870]" />
          <h2 className="font-serif text-lg font-bold text-[#f0d870]">
            An Giang Qua Ống Kính
          </h2>
        </div>

        {/* Dải cuộn phim 35mm có lỗ răng cưa trên & dưới */}
        <div className="bg-[#120d0a] py-2.5 border-y border-[#3b2c22] shadow-inner">
          <div className="ag-filmstrip-holes mb-2.5" aria-hidden="true" />

          <div
            className={`ag-marquee-track gap-4 px-3 ${
              lightboxIdx !== null ? "ag-marquee-paused" : ""
            }`}
          >
            {[...GALLERY_STRIP_IMAGES, ...GALLERY_STRIP_IMAGES].map((frame, i) => {
              const realIdx = i % GALLERY_STRIP_IMAGES.length;
              return (
                <button
                  key={`${frame.location}-${i}`}
                  type="button"
                  onClick={() => setLightboxIdx(realIdx)}
                  aria-label={`Xem ảnh lớn: ${frame.location} (${frame.zoneLabel})`}
                  className="group relative w-64 sm:w-72 shrink-0 bg-[#1f1712] p-2 rounded-lg border border-[#3d2e24] hover:border-[#f0d870]/70 transition-all text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#f0d870]"
                >
                  <div className="relative h-40 sm:h-44 rounded overflow-hidden bg-black">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={frame.src}
                      alt={frame.alt}
                      loading="lazy"
                      onError={handleImageFallback}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                    <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/55 text-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <ZoomIn className="w-3.5 h-3.5" />
                    </span>
                    <div className="absolute bottom-2 inset-x-2.5 flex items-end justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">
                        {frame.location}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-[#d4af37]/90 text-[#122a21] font-bold shrink-0">
                        {frame.zoneLabel}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="ag-filmstrip-holes mt-2.5" aria-hidden="true" />
        </div>
      </section>

      {/* Lightbox Modal xem ảnh lớn (#22) */}
      {activeLightboxFrame && lightboxIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxFrame.location}
          onClick={() => setLightboxIdx(null)}
          className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-[#1b1410] rounded-2xl border border-white/15 shadow-2xl overflow-hidden"
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-white/10 text-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2.5 py-0.5 rounded-full bg-[#d4af37] text-[#122a21] text-xs font-bold shrink-0">
                  {activeLightboxFrame.zoneLabel}
                </span>
                <h3 className="font-serif text-base sm:text-lg font-bold truncate">
                  {activeLightboxFrame.location}
                </h3>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-mono text-white/65">
                  {lightboxIdx + 1} / {GALLERY_STRIP_IMAGES.length}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  aria-label="Đóng ảnh lớn"
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Main Large Photo + Prev / Next */}
            <div className="relative bg-black flex items-center justify-center aspect-[16/10] max-h-[74vh] w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeLightboxFrame.src}
                alt={activeLightboxFrame.alt}
                onError={handleImageFallback}
                className="w-full h-full object-contain"
              />

              <button
                type="button"
                aria-label="Ảnh trước"
                onClick={() =>
                  setLightboxIdx(
                    (lightboxIdx - 1 + GALLERY_STRIP_IMAGES.length) %
                      GALLERY_STRIP_IMAGES.length
                  )
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/65 hover:bg-[#d4af37] text-white hover:text-[#122a21] border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                aria-label="Ảnh tiếp theo"
                onClick={() =>
                  setLightboxIdx((lightboxIdx + 1) % GALLERY_STRIP_IMAGES.length)
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/65 hover:bg-[#d4af37] text-white hover:text-[#122a21] border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== BAND 5: TRẢI NGHIỆM BẢN ĐỊA & VOUCHER (WARM SAND) ===== */}
      {(experiences.length > 0 || vouchers.length > 0) && (
        <section className="bg-[#f4efeb] py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            {experiences.length > 0 && (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                  <Reveal>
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
                            src={getExperienceImage(exp.id, exp.name)}
                            alt={exp.name}
                            loading="lazy"
                            onError={handleImageFallback}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#122a21]/85 text-[#f0d870] text-xs font-semibold">
                            {ZONE_META[exp.zoneCode]?.shortName || exp.zoneName}
                          </span>
                        </div>
                        <div className="p-5 flex-1 flex flex-col">
                          <h3 className="font-serif text-lg font-bold text-[#1c3d31] mb-4">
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
            )}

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
                        <div className="text-xs text-[#6b7280] mt-0.5">
                          Đơn từ {formatVnd(v.minOrder)}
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
      )}

      {/* ===== BAND 6: CẨM NANG DU LỊCH (WHITE) ===== */}
      {blogs.length > 0 && (
        <section className="bg-white py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <Reveal>
                <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1c3d31]">
                  Kinh Nghiệm Du Lịch An Giang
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
                        src={getBlogImage(post.slug, post.title)}
                        alt={post.title}
                        loading="lazy"
                        onError={handleImageFallback}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </Link>
                    <div className="p-5 flex-1 flex flex-col">
                      <Link href={`/blog/${post.slug}`}>
                        <h3 className="font-serif text-lg font-bold text-[#1c3d31] group-hover:text-[#d4af37] transition-colors line-clamp-2 mb-2">
                          {post.title}
                        </h3>
                      </Link>
                      <p className="text-sm text-[#6b7280] line-clamp-3 mb-4 leading-relaxed">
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
      )}

      {/* ===== BAND 7: KHỐI DÀNH CHO CHỦ HOMESTAY (#20) ===== */}
      <section className="bg-[#1c3d31] py-12 sm:py-14 text-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <Reveal className="lg:col-span-7 space-y-4">
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white leading-tight">
              Đưa homestay của bạn đến với nhiều du khách hơn
            </h2>
            <p className="text-white/85 text-sm sm:text-base leading-relaxed max-w-2xl">
              Quản lý phòng dễ dàng, không lo trùng lịch. Bạn nhận 85% doanh thu sau khi khách trả phòng.
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm text-white/95 pt-1">
              {[
                "Chủ động mở/khóa lịch phòng",
                "Tự đặt giá cuối tuần, mùa lễ",
                "Thanh toán VietQR tự động",
                "Được giới thiệu trong bài cẩm nang",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#f0d870] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link href="/register?role=HOST" className="ag-btn-gold px-6 py-3 text-sm">
                Đăng ký làm Chủ Homestay
              </Link>
              <Link
                href={hostLoginHref}
                className="px-6 py-3 rounded-full border border-white/40 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Đăng nhập chủ nhà
              </Link>
            </div>
          </Reveal>

          {/* Clean Real An Giang Homestay Visual Frame without fake mock stats */}
          <div className="lg:col-span-5">
            <div className="relative aspect-[16/10] rounded-2xl border border-white/15 shadow-2xl overflow-hidden bg-[#122a21]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getHomestayImage("huong-tram-homestay-tra-su")}
                alt="Không gian Homestay tại An Giang"
                loading="lazy"
                onError={handleImageFallback}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#122a21]/85 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3">
                <span className="font-serif text-base font-bold text-white">
                  Đồng hành cùng Chủ Homestay An Giang
                </span>
                <span className="px-3 py-1 rounded-full bg-[#d4af37] text-[#122a21] text-xs font-bold shrink-0">
                  85% doanh thu
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
