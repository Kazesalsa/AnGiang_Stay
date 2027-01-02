"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Film,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
  Users,
  X,
  ZoomIn,
} from "lucide-react";
import { VoucherStrip } from "@/components/home/VoucherStrip";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { HomestayCard } from "@/components/homestay/HomestayCard";
import type { MapMarkerItem } from "@/components/map/LeafletMap";
import { FaqAccordion } from "@/components/seo/FaqAccordion";
import { DateFieldVi } from "@/components/ui/DateFieldVi";
import { Reveal } from "@/components/ui/Reveal";
import { SafeImage } from "@/components/ui/SafeImage";

const ThatSonIntroOverlay = dynamic(
  () => import("@/components/home/ThatSonIntroOverlay").then((m) => m.ThatSonIntroOverlay),
  { ssr: false },
);

const LeafletMap = dynamic(
  () => import("@/components/map/LeafletMap").then((m) => m.LeafletMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[420px] bg-[#122a21] flex items-center justify-center text-sm text-white/75">
        Đang tải bản đồ An Giang...
      </div>
    ),
  },
);
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { addDays, formatVnd, toIsoDate, ZONE_META } from "@/lib/format";
import { BOT_UA_PATTERN, HOME_FAQS, zonePath } from "@/lib/seo";
import {
  GALLERY_STRIP_IMAGES,
  getBlogImage,
  getExperienceImage,
  getHomestayAddress,
  getHomestayImage,
  HERO_SLIDES,
  ZONE_IMAGES,
} from "@/lib/media";
import type {
  Attraction,
  BlogPost,
  Experience,
  HomestaySummary,
  Voucher,
  ZoneCode,
} from "@/types/api";

const ZONE_ORDER: ZoneCode[] = ["CHAU_DOC", "TINH_BIEN", "TRI_TON", "LONG_XUYEN"];
const WRAP = "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8";
const H2 = "font-serif text-3xl sm:text-4xl font-bold text-[#1c3d31]";
const CTA =
  "inline-flex items-center gap-1.5 text-sm font-semibold text-[#1c3d31] hover:text-[#d4af37] transition-colors";
const LBL = "flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#4b5563]";
const FIELD =
  "w-full bg-transparent text-sm font-semibold text-[#1c3d31] mt-0.5 focus:outline-none";
const GOLD_HOVER =
  "hover:bg-[#d4af37] hover:text-[#122a21] hover:border-[#d4af37] flex items-center justify-center transition-all cursor-pointer";
const IMG_ZOOM =
  "w-full h-full object-cover transition-transform duration-500 group-hover:scale-105";
const CARD = "ag-card overflow-hidden flex flex-col h-full group";

const Photo = ({
  src,
  alt,
  className,
  lazy = true,
  priority = false,
  sizes = "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw",
}: {
  src: string;
  alt: string;
  className: string;
  lazy?: boolean;
  priority?: boolean;
  sizes?: string;
}) => (
  <SafeImage
    src={src}
    alt={alt}
    sizes={sizes}
    priority={priority || !lazy}
    fetchPriority={priority ? "high" : undefined}
    className={className}
  />
);
const Band = ({
  tone,
  inner = "",
  children,
}: {
  tone: string;
  inner?: string;
  children: React.ReactNode;
}) => (
  <section className={`py-16 sm:py-20 ${tone}`}>
    <div className={`${WRAP} ${inner}`}>{children}</div>
  </section>
);
const Head = ({
  title,
  href,
  cta,
  mb = "mb-10",
}: {
  title: string;
  href: string;
  cta: string;
  mb?: string;
}) => (
  <div className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 ${mb}`}>
    <Reveal>
      <h2 className={H2}>{title}</h2>
    </Reveal>
    <Link href={href} className={CTA}>
      {cta} <ArrowRight className="w-4 h-4" />
    </Link>
  </div>
);
const SearchCell = ({
  cls,
  last,
  children,
}: {
  cls: string;
  last?: boolean;
  children: React.ReactNode;
}) => (
  <div className={`${cls} px-3 py-1.5 ${last ? "" : "lg:border-r border-black/10"}`}>
    {children}
  </div>
);

function HeroSearch({ initialTodayIso }: { initialTodayIso?: string }) {
  const router = useRouter();
  const [todayIso] = useState(() => initialTodayIso || toIsoDate(new Date()));
  const defIn = useMemo(() => addDays(todayIso, 1), [todayIso]);
  const defOut = useMemo(() => addDays(todayIso, 3), [todayIso]);
  const [zoneCode, setZoneCode] = useState("");
  const [checkIn, setCheckIn] = useState(defIn);
  const [checkOut, setCheckOut] = useState(defOut);
  const [guests, setGuests] = useState(2);
  const dirty = zoneCode !== "" || checkIn !== defIn || checkOut !== defOut || guests !== 2;
  const minOut = addDays(checkIn || todayIso, 1);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({
      zoneCode,
      checkIn,
      checkOut,
      guests: guests ? String(guests) : "",
    }))
      if (v) params.set(k, v);
    router.push(`/homestays?${params.toString()}`);
  };
  const reset = () => {
    setZoneCode("");
    setCheckIn(defIn);
    setCheckOut(defOut);
    setGuests(2);
  };
  const onCheckIn = (next: string) => {
    if (!next) return;
    const safeIn = next < todayIso ? todayIso : next;
    setCheckIn(safeIn);
    if (safeIn >= checkOut) setCheckOut(addDays(safeIn, 1));
  };

  return (
    <form
      onSubmit={submit}
      className="mt-8 max-w-5xl mx-auto bg-white/95 backdrop-blur-md rounded-2xl lg:rounded-full p-3 sm:p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.3)] border border-white/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 text-left"
    >
      <SearchCell cls="lg:col-span-3">
        <label htmlFor="hero-zone" className={LBL}>
          <MapPin className="w-3.5 h-3.5 text-[#1c3d31]" /> Khu vực
        </label>
        <select
          id="hero-zone"
          value={zoneCode}
          onChange={(e) => setZoneCode(e.target.value)}
          className={FIELD}
        >
          <option value="">Tất cả An Giang</option>
          {ZONE_ORDER.map((z) => (
            <option key={z} value={z}>
              {ZONE_META[z].label}
            </option>
          ))}
        </select>
      </SearchCell>
      <SearchCell cls="lg:col-span-3">
        <DateFieldVi
          id="hero-checkin"
          label="Nhận phòng"
          variant="hero"
          min={todayIso}
          value={checkIn}
          onChange={onCheckIn}
        />
      </SearchCell>
      <SearchCell cls="lg:col-span-3">
        <DateFieldVi
          id="hero-checkout"
          label="Trả phòng"
          variant="hero"
          min={minOut}
          value={checkOut}
          onChange={(o) => o && setCheckOut(o < minOut ? minOut : o)}
        />
      </SearchCell>
      <SearchCell cls="lg:col-span-1" last>
        <label htmlFor="hero-guests" className={LBL}>
          <Users className="w-3.5 h-3.5 text-[#1c3d31]" /> Khách
        </label>
        <input
          id="hero-guests"
          type="number"
          min={1}
          max={12}
          value={guests}
          onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
          className={FIELD}
        />
      </SearchCell>
      <div className="sm:col-span-2 lg:col-span-2 flex items-center gap-1.5">
        {dirty && (
          <button
            type="button"
            onClick={reset}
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
          <Search className="w-4 h-4" /> Tìm phòng
        </button>
      </div>
    </form>
  );
}

function Hero({ initialTodayIso }: { initialTodayIso?: string }) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [extraSlidesMounted, setExtraSlidesMounted] = useState(false);
  const [textVisible, setTextVisible] = useState(true);
  const total = HERO_SLIDES.length;
  const changeSlide = useCallback(
    (to: (cur: number) => number, delayMs: number) => {
      setExtraSlidesMounted(true);
      setTextVisible(false);
      setTimeout(() => {
        setSlideIdx((cur) => (to(cur) + total) % total);
        setTextVisible(true);
      }, delayMs);
    },
    [total],
  );

  useEffect(() => {
    const idleTimer = window.setTimeout(() => setExtraSlidesMounted(true), 2500);
    const timer = window.setInterval(() => changeSlide((cur) => cur + 1, 220), 6000);
    return () => {
      window.clearTimeout(idleTimer);
      window.clearInterval(timer);
    };
  }, [changeSlide]);

  const slide = HERO_SLIDES[slideIdx];
  return (
    <section className="relative min-h-[86vh] flex flex-col justify-center overflow-hidden bg-[#122a21] pt-24 pb-14">
      {HERO_SLIDES.map((s, idx) =>
        idx === 0 || extraSlidesMounted ? (
          <div
            key={s.titleGold}
            aria-hidden={idx !== slideIdx}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${idx === slideIdx ? "opacity-100" : "opacity-0"}`}
          >
            <Photo
              src={s.image}
              alt={s.titleGold}
              lazy={idx !== 0}
              priority={idx === 0}
              sizes="100vw"
              className="object-cover scale-[1.02]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0d1f18]/65 via-[#122a21]/38 to-[#122a21]/82" />
          </div>
        ) : null,
      )}
      <div className={`relative z-10 ${WRAP} w-full text-center`}>
        <div
          className={`transition-all duration-400 ease-out ${textVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"}`}
        >
          <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight max-w-4xl mx-auto">
            {slide.titleTop}
            <span className="block italic text-[#f0d870] mt-1">{slide.titleGold}</span>
          </h1>
          <p className="mt-4 text-white/85 text-sm sm:text-base lg:text-lg max-w-2xl mx-auto leading-relaxed">
            {slide.subtitle}
          </p>
        </div>
        <HeroSearch initialTodayIso={initialTodayIso} />
        <div className="mt-8 flex items-center justify-center gap-1">
          {HERO_SLIDES.map((_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Slide ${idx + 1}`}
              onClick={() => changeSlide(() => idx, 180)}
              className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center cursor-pointer group/dot"
            >
              <span
                className={`block h-2 rounded-full transition-all duration-300 ${idx === slideIdx ? "w-7 bg-[#d4af37]" : "w-2 bg-white/40 group-hover/dot:bg-white/70"}`}
              />
            </button>
          ))}
          {(
            [
              ["Slide trước", -1, ChevronLeft, "ml-2"],
              ["Slide sau", 1, ChevronRight, ""],
            ] as const
          ).map(([label, d, Icon, ml]) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              onClick={() => changeSlide((cur) => cur + d, 180)}
              className={`${ml} w-9 h-9 rounded-full border border-white/30 text-white ${GOLD_HOVER}`}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function Filmstrip() {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const total = GALLERY_STRIP_IMAGES.length;
  const go = useCallback(
    (d: number) => setOpenIdx((i) => (i === null ? null : (i + d + total) % total)),
    [total],
  );

  useEffect(() => {
    if (openIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) =>
      e.key === "Escape"
        ? setOpenIdx(null)
        : e.key === "ArrowLeft"
          ? go(-1)
          : e.key === "ArrowRight" && go(1);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openIdx, go]);

  const frame = openIdx !== null ? GALLERY_STRIP_IMAGES[openIdx] : null;
  const close = () => setOpenIdx(null);
  return (
    <>
      <section className="bg-[#1b1410] py-8 overflow-hidden border-y border-[#3b2c22] text-[#f4efeb]">
        <div className="max-w-7xl mx-auto px-4 mb-4 flex items-center gap-2">
          <Film className="w-4 h-4 text-[#f0d870]" />
          <h2 className="font-serif text-lg font-bold text-[#f0d870]">An Giang Qua Ống Kính</h2>
        </div>
        <div className="bg-[#120d0a] py-2.5 border-y border-[#3b2c22] shadow-inner">
          <div className="ag-filmstrip-holes mb-2.5" aria-hidden="true" />
          <div
            className={`ag-marquee-track gap-4 px-3 ${openIdx !== null ? "ag-marquee-paused" : ""}`}
          >
            {[...GALLERY_STRIP_IMAGES, ...GALLERY_STRIP_IMAGES].map((f, i) => (
              <button
                key={`${f.location}-${i}`}
                type="button"
                onClick={() => setOpenIdx(i % total)}
                aria-label={`${f.location} ${f.zoneLabel} — Xem ảnh lớn`}
                className="group relative w-64 sm:w-72 shrink-0 bg-[#1f1712] p-2 rounded-lg border border-[#3d2e24] hover:border-[#f0d870]/70 transition-all text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#f0d870]"
              >
                <div className="relative h-40 sm:h-44 rounded overflow-hidden bg-black">
                  <Photo
                    src={f.src}
                    alt={f.alt}
                    sizes="288px"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                  <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/55 text-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <ZoomIn className="w-3.5 h-3.5" />
                  </span>
                  <div className="absolute bottom-2 inset-x-2.5 flex items-end justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">{f.location}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-[#d4af37]/90 text-[#122a21] font-bold shrink-0">
                      {f.zoneLabel}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
          <div className="ag-filmstrip-holes mt-2.5" aria-hidden="true" />
        </div>
      </section>

      {frame && openIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={frame.location}
          onClick={close}
          className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-[#1b1410] rounded-2xl border border-white/15 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-white/10 text-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2.5 py-0.5 rounded-full bg-[#d4af37] text-[#122a21] text-xs font-bold shrink-0">
                  {frame.zoneLabel}
                </span>
                <h3 className="font-serif text-base sm:text-lg font-bold truncate">
                  {frame.location}
                </h3>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-mono text-white/65">
                  {openIdx + 1} / {total}
                </span>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Đóng ảnh lớn"
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="relative bg-black flex items-center justify-center aspect-[16/10] max-h-[74vh] w-full">
              <Photo
                src={frame.src}
                alt={frame.alt}
                lazy={false}
                className="w-full h-full object-contain"
              />
              {(
                [
                  ["Ảnh trước", -1, "left-3", ChevronLeft],
                  ["Ảnh tiếp theo", 1, "right-3", ChevronRight],
                ] as const
              ).map(([label, d, side, Icon]) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  onClick={() => go(d)}
                  className={`absolute ${side} top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/65 hover:bg-[#d4af37] text-white hover:text-[#122a21] border border-white/20 flex items-center justify-center transition-colors cursor-pointer`}
                >
                  <Icon className="w-5 h-5" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const take = <T,>(r: PromiseSettledResult<T>, set: (v: T) => void) =>
  r.status === "fulfilled" && set(r.value);

export interface HomeInitialData {
  homestays: HomestaySummary[];
  attractions: Attraction[];
  experiences: Experience[];
  vouchers: Voucher[];
  blogs: BlogPost[];
}

export function HomeClient({
  initialData,
  initialTodayIso,
}: {
  initialData?: HomeInitialData;
  initialTodayIso?: string;
}) {
  const { user } = useAuth();
  const [homestays, setHomestays] = useState<HomestaySummary[]>(initialData?.homestays ?? []);
  const [attractions, setAttractions] = useState<Attraction[]>(initialData?.attractions ?? []);
  const [experiences, setExperiences] = useState<Experience[]>(initialData?.experiences ?? []);
  const [vouchers, setVouchers] = useState<Voucher[]>(initialData?.vouchers ?? []);
  const [blogs, setBlogs] = useState<BlogPost[]>(initialData?.blogs ?? []);
  const [showIntro, setShowIntro] = useState(false);
  const [mapMounted, setMapMounted] = useState(false);
  const mapSentinelRef = useRef<HTMLDivElement | null>(null);
  const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

  useIsoLayoutEffect(() => {
    const clearBoot = () => document.documentElement.classList.remove("ag-intro-boot");
    try {
      // Chỉ bật intro khi có ?intro=1 (không chặn LCP cho CrUX, Chrome DevTools Lighthouse hay bot)
      const wantsIntro = new URLSearchParams(window.location.search).get("intro") === "1";
      if (
        !wantsIntro ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        navigator.webdriver ||
        new RegExp(BOT_UA_PATTERN, "i").test(navigator.userAgent)
      ) {
        clearBoot();
        return;
      }
      setShowIntro(true);
      const raf = window.requestAnimationFrame(clearBoot);
      return () => {
        window.cancelAnimationFrame(raf);
        clearBoot();
      };
    } catch {
      clearBoot();
    }
  }, []);

  useEffect(() => {
    if (mapMounted) return;
    const node = mapSentinelRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setMapMounted(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setMapMounted(true);
          io.disconnect();
        }
      },
      { rootMargin: "300px" },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [mapMounted]);

  useEffect(() => {
    if (
      initialData &&
      (initialData.homestays.length > 0 ||
        initialData.attractions.length > 0 ||
        initialData.blogs.length > 0)
    ) {
      return;
    }
    let active = true;
    Promise.allSettled([
      api.public.homestays({ page: 0, size: 6 }),
      api.public.attractions(),
      api.public.experiences(),
      api.public.vouchers(),
      api.public.blogs({ page: 0, size: 3 }),
    ]).then(([h, a, e, v, b]) => {
      if (!active) return;
      take(h, (r) => setHomestays(r.content));
      take(a, setAttractions);
      take(e, (r) => setExperiences(r.slice(0, 6)));
      take(v, (r) => setVouchers(r.slice(0, 3)));
      take(b, (r) => setBlogs(r.content));
    });
    return () => {
      active = false;
    };
  }, [initialData]);

  const mapMarkers: MapMarkerItem[] = useMemo(
    () => [
      ...homestays.map((h): MapMarkerItem => ({
        id: `hs-${h.id}`,
        lat: Number(h.lat),
        lng: Number(h.lng),
        title: h.name,
        subtitle: getHomestayAddress(h, h.zoneName),
        type: "homestay",
        href: `/homestays/${h.slug}`,
        priceText: `${formatVnd(h.minBasePrice)} / đêm`,
        rating: h.reviewCount > 0 ? Number(h.avgRating) : undefined,
      })),
      ...attractions
        .slice(0, 12)
        .map((a): MapMarkerItem => ({
          id: `at-${a.id}`,
          lat: Number(a.lat),
          lng: Number(a.lng),
          title: a.name,
          subtitle: a.zoneName,
          category: a.category,
          type: "attraction",
        })),
    ],
    [homestays, attractions],
  );

  const hostLoginHref =
    user && (user.role === "HOST" || user.role === "ADMIN") ? "/host" : "/login?redirect=%2Fhost";

  return (
    <>
      {showIntro && <ThatSonIntroOverlay open={showIntro} onFinish={() => setShowIntro(false)} />}
      <SiteHeader />
      <Hero initialTodayIso={initialTodayIso} />

      <Band tone="bg-white">
        <Reveal className="text-center max-w-2xl mx-auto mb-12">
          <h2 className={H2}>04 Phân Khu Du Lịch An Giang</h2>
          <p className="mt-3 text-sm sm:text-base text-[#4b5563]">
            Từ hành hương Núi Sam, rừng tràm Trà Sư đến cánh đồng thốt nốt Tri Tôn và chợ nổi Long
            Xuyên.
          </p>
        </Reveal>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {ZONE_ORDER.map((code, idx) => {
            const meta = ZONE_META[code];
            return (
              <Reveal key={code} index={idx}>
                <Link
                  href={zonePath(code)}
                  className="group relative block aspect-[3/4] rounded-[20px] overflow-hidden shadow-[0_8px_28px_rgba(18,42,33,0.12)]"
                >
                  <Photo
                    src={ZONE_IMAGES[code]}
                    alt={meta.label}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#122a21]/90 via-[#122a21]/25 to-transparent" />
                  <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[#f0d870] text-xs font-semibold">
                    {meta.shortName}
                  </span>
                  <div className="absolute bottom-0 inset-x-0 p-5 text-white">
                    <h3 className="font-serif text-xl font-bold group-hover:text-[#f0d870] transition-colors">
                      {meta.label}
                    </h3>
                    <p className="text-xs text-white/80 mt-1.5 line-clamp-2">{meta.tagline}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#f0d870]">
                      Xem homestay <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </Band>

      {homestays.length > 0 && (
        <Band tone="bg-[#f4efeb]">
          <Head title="Homestay Nổi Bật Tại An Giang" href="/homestays" cta="Xem tất cả Homestay" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {homestays.slice(0, 6).map((h, idx) => (
              <Reveal key={h.id} index={idx}>
                <HomestayCard homestay={h} />
              </Reveal>
            ))}
          </div>
        </Band>
      )}

      <Band tone="bg-[#1c3d31] text-white">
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
        <div
          ref={mapSentinelRef}
          className="rounded-2xl overflow-hidden border-2 border-white/15 shadow-2xl"
        >
          {mapMounted ? (
            <LeafletMap markers={mapMarkers} className="w-full h-[420px]" />
          ) : (
            <div className="w-full h-[420px] bg-[#122a21] flex items-center justify-center text-sm text-white/80">
              Bản đồ GPS An Giang sẽ tự động hiển thị khi cuộn tới...
            </div>
          )}
        </div>
      </Band>

      <Filmstrip />

      {(experiences.length > 0 || vouchers.length > 0) && (
        <Band tone="bg-[#f4efeb]" inner="space-y-14">
          {experiences.length > 0 && (
            <div>
              <Head
                title="Trải Nghiệm Du Lịch Bản Địa"
                href="/experiences"
                cta="Xem tất cả trải nghiệm"
                mb="mb-8"
              />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {experiences.slice(0, 3).map((exp, idx) => (
                  <Reveal key={exp.id} index={idx}>
                    <div className={CARD}>
                      <div className="aspect-[16/10] overflow-hidden relative bg-[#1c3d31]/10">
                        <Photo
                          src={getExperienceImage(exp.id, exp.name)}
                          alt={exp.name}
                          className={IMG_ZOOM}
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
                            <span className="text-xs font-normal text-[#4b5563]"> / khách</span>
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
          <VoucherStrip vouchers={vouchers} title="Mã Ưu Đãi Đang Mở" Heading="h3" />
        </Band>
      )}

      {blogs.length > 0 && (
        <Band tone="bg-white">
          <Head title="Kinh Nghiệm Du Lịch An Giang" href="/blog" cta="Xem tất cả bài viết" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {blogs.slice(0, 3).map((post, idx) => (
              <Reveal key={post.id} index={idx}>
                <article className={CARD}>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="block aspect-[16/10] overflow-hidden relative bg-[#f4efeb]"
                  >
                    <Photo
                      src={getBlogImage(post.slug, post.title)}
                      alt={post.title}
                      className={IMG_ZOOM}
                    />
                  </Link>
                  <div className="p-5 flex-1 flex flex-col">
                    <Link href={`/blog/${post.slug}`}>
                      <h3 className="font-serif text-lg font-bold text-[#1c3d31] group-hover:text-[#d4af37] transition-colors line-clamp-2 mb-2">
                        {post.title}
                      </h3>
                    </Link>
                    <p className="text-sm text-[#4b5563] line-clamp-3 mb-4 leading-relaxed">
                      {post.metaDesc}
                    </p>
                    <Link href={`/blog/${post.slug}`} className={`mt-auto ${CTA}`}>
                      Đọc tiếp <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </Band>
      )}

      <Band tone="bg-[#f4efeb]">
        <div className="max-w-4xl mx-auto space-y-6">
          <FaqAccordion
            title="Câu Hỏi Thường Gặp Về Đặt Phòng Homestay An Giang"
            subtitle="Thông tin nhanh về hệ thống ThatSon Trails (Thất Sơn Trails / AnGiangStay — An Giang Stay), lịch trống phòng real-time, thanh toán PayOS VietQR và trải nghiệm bản địa."
            items={HOME_FAQS}
          />
          <div className="text-center pt-2">
            <Link href="/gioi-thieu" className={CTA}>
              Xem chi tiết về ThatSon Trails & toàn bộ hỏi đáp <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </Band>

      <section className="bg-[#1c3d31] py-12 sm:py-14 text-white relative overflow-hidden">
        <div className={`${WRAP} grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center`}>
          <Reveal className="lg:col-span-7 space-y-4">
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white leading-tight">
              Đưa homestay của bạn đến với nhiều du khách hơn
            </h2>
            <p className="text-white/85 text-sm sm:text-base leading-relaxed max-w-2xl">
              Quản lý phòng dễ dàng, không lo trùng lịch. Bạn nhận 85% doanh thu sau khi khách trả
              phòng.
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
          <div className="lg:col-span-5">
            <div className="relative aspect-[16/10] rounded-2xl border border-white/15 shadow-2xl overflow-hidden bg-[#122a21]">
              <Photo
                src={getHomestayImage("huong-tram-homestay-tra-su")}
                alt="Không gian Homestay tại An Giang"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#122a21]/85 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3">
                <span className="font-serif text-base font-bold text-white">
                  Đồng hành cùng Chủ Homestay An Giang
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#d4af37] text-[#122a21] shrink-0">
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
