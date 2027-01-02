"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import clsx from "clsx";
import {
  ArrowRight,
  BedDouble,
  CheckCircle2,
  Compass,
  ExternalLink,
  Images,
  MapPin,
  MessageSquare,
  Share2,
  Star,
  User as UserIcon,
  Users,
  ZoomIn,
} from "lucide-react";
import { BookingWidget } from "@/components/homestay/BookingWidget";
import { HomestayCard } from "@/components/homestay/HomestayCard";
import { RoomCalendar } from "@/components/homestay/RoomCalendar";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import type { MapMarkerItem } from "@/components/map/LeafletMap";
import { CopyButton } from "@/components/ui/CopyButton";

const LeafletMap = dynamic(
  () => import("@/components/map/LeafletMap").then((m) => m.LeafletMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[300px] bg-[#e9e3dc] flex items-center justify-center text-xs text-[#1c3d31]">
        Đang tải bản đồ...
      </div>
    ),
  },
);
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import { Pagination } from "@/components/ui/Pagination";
import { SafeImage } from "@/components/ui/SafeImage";
import { api } from "@/lib/api";
import {
  addDays,
  buildGoogleMapsUrl,
  findVerifiedAttractionMapsUrl,
  formatDateVi,
  formatVnd,
  toIsoDate,
  ZONE_META,
} from "@/lib/format";
import {
  getBlogImage,
  getHomestayAddress,
  getHomestayDescription,
  getHomestayGallery,
} from "@/lib/media";
import { zonePath } from "@/lib/seo";
import { trackEvent } from "@/lib/tracking";
import type { BlogPost, HomestayDetail, HomestaySummary, Review } from "@/types/api";

const REVIEWS_PER_PAGE = 5;
const COPY_BTN =
  "py-2.5 px-3 rounded-xl border border-[#1c3d31]/20 text-xs font-semibold text-[#1c3d31] hover:bg-[#f4efeb] inline-flex items-center justify-center gap-1.5 cursor-pointer";

function Card({
  title,
  icon,
  right,
  className,
  children,
  ...rest
}: {
  title: string;
  icon?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
  ref?: React.Ref<HTMLElement>;
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <section
      {...rest}
      className={clsx(
        "bg-white rounded-2xl p-5 sm:p-6 border border-black/5 shadow-sm space-y-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-bold text-[#1c3d31]">
          {icon}
          {title}
        </h2>
        {right}
      </div>
      {children}
    </section>
  );
}

/** Đánh giá: 5/trang, mới nhất trước, cuộn về đầu mục khi chuyển trang (SSR trang 1 khớp JSON-LD). */
function ReviewsSection({
  homestay,
  initialReviews = [],
}: {
  homestay: HomestayDetail;
  initialReviews?: Review[];
}) {
  const [page, setPage] = useState(1);
  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [total, setTotal] = useState(homestay.reviewCount);
  const sectionRef = useRef<HTMLElement>(null);
  const mounted = useRef(false);
  const skippedInitialRef = useRef(false);

  useEffect(() => {
    if (
      !skippedInitialRef.current &&
      page === 1 &&
      (initialReviews.length > 0 || homestay.reviewCount === 0)
    ) {
      skippedInitialRef.current = true;
      return;
    }
    skippedInitialRef.current = true;
    let active = true;
    api.public
      .homestayReviews(homestay.id, page - 1, REVIEWS_PER_PAGE)
      .then((res) => {
        if (active) {
          setReviews(res.content);
          setTotal(res.totalElements);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [homestay.id, homestay.reviewCount, initialReviews.length, page]);

  const changePage = useCallback((next: number) => {
    setPage(next);
    mounted.current = true;
  }, []);
  useEffect(() => {
    if (mounted.current) sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [page]);

  return (
    <Card
      ref={sectionRef}
      id="reviews"
      title="Đánh Giá Của Khách Hàng"
      icon={<MessageSquare className="w-5 h-5" />}
      className="scroll-mt-24"
      right={
        homestay.reviewCount > 0 && (
          <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1c3d31]">
            <Star className="w-4 h-4 fill-[#d4af37] text-[#d4af37]" />
            {Number(homestay.avgRating || 0).toFixed(1)} / 5 ({homestay.reviewCount})
          </div>
        )
      }
    >
      {reviews.length === 0 ? (
        <p className="text-sm text-[#4b5563]">Chưa có đánh giá nào.</p>
      ) : (
        <>
          <div className="space-y-4">
            {reviews.map((rv) => (
              <div
                key={rv.id}
                className="p-4 rounded-xl bg-[#f4efeb]/60 border border-black/5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-full bg-[#1c3d31] text-[#f0d870] text-xs font-bold flex items-center justify-center">
                      {rv.reviewerName.slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                      <div className="text-sm font-bold text-[#1c3d31]">{rv.reviewerName}</div>
                      <div className="text-xs text-[#4b5563]">{formatDateVi(rv.createdAt)}</div>
                    </div>
                  </div>
                  <div
                    role="img"
                    className="flex items-center gap-0.5 text-[#d4af37]"
                    aria-label={`${rv.rating} sao`}
                  >
                    {Array.from({ length: rv.rating }, (_, i) => (
                      <Star key={i} aria-hidden="true" className="w-3.5 h-3.5 fill-[#d4af37]" />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-[#2c2c2c] leading-relaxed">{rv.comment}</p>
              </div>
            ))}
          </div>
          <Pagination
            page={page}
            limit={REVIEWS_PER_PAGE}
            total={total}
            summaryLabel="đánh giá"
            onPageChange={changePage}
            className="shadow-none"
          />
        </>
      )}
    </Card>
  );
}

export function HomestayDetailClient({
  initialHomestay,
  initialReviews = [],
  initialTodayIso,
  initialCheckIn,
  initialCheckOut,
  relatedHomestays = [],
  relatedBlogs = [],
}: {
  initialHomestay: HomestayDetail;
  initialReviews?: Review[];
  initialTodayIso?: string;
  initialCheckIn?: string;
  initialCheckOut?: string;
  relatedHomestays?: HomestaySummary[];
  relatedBlogs?: BlogPost[];
}) {
  const [todayIso] = useState(() => initialTodayIso || toIsoDate(new Date()));
  const defaultCheckIn = initialCheckIn || addDays(todayIso, 1);
  const defaultCheckOut = initialCheckOut || addDays(defaultCheckIn, 2);
  const [homestay, setHomestay] = useState<HomestayDetail>(initialHomestay);
  const [checkIn, setCheckIn] = useState(defaultCheckIn);
  const [checkOut, setCheckOut] = useState(defaultCheckOut);
  const [panelVisible, setPanelVisible] = useState(true);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [mapMounted, setMapMounted] = useState(false);
  const mapSentinelRef = useRef<HTMLDivElement | null>(null);
  const skippedInitialFetchRef = useRef(false);

  const rooms = useMemo(
    () => homestay.roomTypes.flatMap((rt) => rt.rooms.map((room) => ({ room, rt }))),
    [homestay.roomTypes],
  );
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(
    () => rooms.find(({ room }) => room.isActive)?.room.id ?? null,
  );
  const selected = rooms.find(({ room }) => room.id === selectedRoomId);
  const minPrice = Math.min(...homestay.roomTypes.map((rt) => rt.basePrice));

  const gallery = useMemo(() => getHomestayGallery(homestay), [homestay]);
  const lightboxImages = useMemo(
    () => gallery.map((src, idx) => ({ src, alt: `${homestay.name} — Ảnh ${idx + 1}` })),
    [gallery, homestay.name],
  );
  const address = getHomestayAddress(homestay, homestay.zoneName);
  const description = getHomestayDescription(homestay);
  const googleMapsUrl = buildGoogleMapsUrl(homestay.lat, homestay.lng, homestay.name);
  const zoneName = ZONE_META[homestay.zoneCode]?.shortName || homestay.zoneName;

  useEffect(() => {
    trackEvent("product_view", {
      homestayId: homestay.id,
      slug: homestay.slug,
      zoneCode: homestay.zoneCode,
    });
  }, [homestay.id, homestay.slug, homestay.zoneCode]);

  useEffect(() => {
    if (
      !skippedInitialFetchRef.current &&
      checkIn === defaultCheckIn &&
      checkOut === defaultCheckOut
    ) {
      skippedInitialFetchRef.current = true;
      return;
    }
    skippedInitialFetchRef.current = true;
    let active = true;
    api.public
      .homestayBySlug(homestay.slug, { checkIn, checkOut })
      .then((fresh) => active && fresh && setHomestay(fresh))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [homestay.slug, checkIn, checkOut, defaultCheckIn, defaultCheckOut]);

  // Thanh CTA di động chỉ hiện khi khung đặt phòng đã cuộn ra khỏi màn hình
  useEffect(() => {
    const panel = document.getElementById("booking-panel");
    if (!panel || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setPanelVisible(entry.isIntersecting), {
      threshold: 0.15,
    });
    io.observe(panel);
    return () => io.disconnect();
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

  const markers: MapMarkerItem[] = useMemo(
    () => [
      {
        id: `hs-${homestay.id}`,
        lat: Number(homestay.lat),
        lng: Number(homestay.lng),
        title: homestay.name,
        subtitle: address,
        type: "homestay",
      },
      ...homestay.nearbyAttractions.map((at): MapMarkerItem => ({
        id: `at-${at.id}`,
        lat: Number(at.lat),
        lng: Number(at.lng),
        title: at.name,
        subtitle: at.distanceKm != null ? `Cách ~${at.distanceKm} km` : at.zoneName,
        category: at.category,
        type: "attraction",
      })),
    ],
    [homestay, address],
  );

  const scrollToBooking = () =>
    document
      .getElementById("booking-panel")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <>
      <SiteHeader />

      <section className="relative h-[50vh] min-h-[360px] flex items-end bg-[#122a21] overflow-hidden">
        <button
          type="button"
          onClick={() => setLightboxIndex(0)}
          aria-label={`Xem tất cả ${gallery.length} ảnh của ${homestay.name}`}
          className="group/hero absolute inset-0 w-full h-full cursor-pointer text-left focus:outline-none"
        >
          <SafeImage
            src={gallery[0]}
            alt={homestay.name}
            priority
            fetchPriority="high"
            sizes="100vw"
            className="object-cover transition-transform duration-700 ease-out group-hover/hero:scale-[1.02]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#122a21] via-[#122a21]/45 to-black/30" />
        </button>
        <div className="relative z-10 pointer-events-none max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 sm:pb-10 w-full text-white flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="min-w-0">
            <nav
              aria-label="Breadcrumb"
              className="pointer-events-auto text-xs text-white/85 flex items-center gap-1.5 mb-3 flex-wrap"
            >
              <Link
                href="/"
                className="inline-flex items-center min-h-[28px] py-1 px-1 hover:text-[#f0d870]"
              >
                Trang chủ
              </Link>
              <span aria-hidden="true">/</span>
              <Link
                href="/homestays"
                className="inline-flex items-center min-h-[28px] py-1 px-1 hover:text-[#f0d870]"
              >
                Homestay
              </Link>
              <span aria-hidden="true">/</span>
              <Link
                href={zonePath(homestay.zoneCode)}
                className="inline-flex items-center min-h-[28px] py-1 px-1 hover:text-[#f0d870]"
              >
                {zoneName}
              </Link>
            </nav>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white max-w-4xl">
              {homestay.name}
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs sm:text-sm">
              <span className="px-3 py-1 rounded-full bg-[#d4af37] text-[#122a21] font-bold">
                {zoneName}
              </span>
              <span className="inline-flex items-center gap-1.5 text-white/90">
                <MapPin className="w-4 h-4 text-[#f0d870]" />
                {address}
              </span>
              {homestay.reviewCount > 0 ? (
                <span className="inline-flex items-center gap-1 text-[#f0d870] font-semibold">
                  <Star className="w-4 h-4 fill-[#f0d870]" />
                  {Number(homestay.avgRating || 0).toFixed(1)}/5 ({homestay.reviewCount} đánh giá)
                </span>
              ) : (
                <span className="text-white/80">Chưa có đánh giá</span>
              )}
              <span className="inline-flex items-center gap-1 text-white/80">
                <UserIcon className="w-4 h-4" />
                Chủ nhà: {homestay.hostName}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLightboxIndex(0)}
            className="pointer-events-auto self-start sm:self-end shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/95 hover:bg-white text-[#1c3d31] text-xs sm:text-sm font-bold shadow-lg border border-black/10 transition-all cursor-pointer"
          >
            <Images className="w-4 h-4 text-[#1c3d31]" />
            <span>Xem tất cả {gallery.length} ảnh</span>
          </button>
        </div>
      </section>

      <main className="bg-[#f4efeb] py-8 sm:py-14 pb-28 lg:pb-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-8 lg:col-start-1 lg:row-start-1 space-y-8 min-w-0">
            {description && (
              <Card title="Giới Thiệu">
                <p className="text-sm text-[#2c2c2c] leading-relaxed whitespace-pre-line">
                  {description}
                </p>
              </Card>
            )}

            <Card title="Hạng Phòng" icon={<BedDouble className="w-5 h-5" />}>
              {homestay.roomTypes.map((rt) => (
                <div
                  key={rt.id}
                  className="rounded-2xl border border-black/10 p-5 bg-[#f4efeb]/40 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-lg font-bold text-[#1c3d31]">{rt.name}</h3>
                      <p className="text-xs text-[#4b5563] flex items-center gap-1.5 mt-0.5">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" /> Tối đa {rt.maxGuests} khách
                      </p>
                    </div>
                    <div className="sm:text-right">
                      <span className="text-lg font-bold text-[#1c3d31]">
                        {formatVnd(rt.basePrice)}
                      </span>
                      <span className="text-xs text-[#4b5563]"> / đêm</span>
                    </div>
                  </div>
                  {rt.amenities && (
                    <div className="flex flex-wrap gap-1.5">
                      {rt.amenities.split(",").map((am) => (
                        <span
                          key={am.trim()}
                          className="px-2.5 py-1 rounded-full bg-white border border-black/5 text-xs text-[#2c2c2c]"
                        >
                          {am.trim()}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-2">
                    {rt.rooms.map((room) => {
                      const avail = room.available !== false && room.isActive;
                      return (
                        <button
                          key={room.id}
                          type="button"
                          disabled={!room.isActive}
                          onClick={() => setSelectedRoomId(room.id)}
                          className={clsx(
                            "px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer inline-flex items-center gap-1.5",
                            selectedRoomId === room.id
                              ? "bg-[#1c3d31] text-[#f0d870] border-[#1c3d31] shadow-sm"
                              : avail
                                ? "bg-white text-[#1c3d31] border-emerald-300 hover:border-[#1c3d31]"
                                : "bg-rose-50 text-rose-700 border-rose-200",
                          )}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Phòng {room.roomCode}
                          {room.available === false && " (Đã đặt)"}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </Card>

            <RoomCalendar
              roomId={selectedRoomId}
              roomLabel={selected?.room.roomCode}
              Heading="h2"
              checkIn={checkIn}
              checkOut={checkOut}
              onSelectDate={(iso) => {
                setCheckIn(iso);
                setCheckOut(addDays(iso, 2));
              }}
            />

            <Card
              title="Hình Ảnh Không Gian"
              icon={<Images className="w-5 h-5" />}
              right={
                <button
                  type="button"
                  onClick={() => setLightboxIndex(0)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1c3d31] hover:text-[#d4af37] transition-colors cursor-pointer"
                >
                  Xem tất cả ({gallery.length})
                </button>
              }
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {gallery.map((src, idx) => (
                  <button
                    key={`${idx}-${src}`}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    aria-label={`Xem ảnh ${idx + 1} trên ${gallery.length} của ${homestay.name}`}
                    className="group relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#f4efeb] cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
                  >
                    <SafeImage
                      src={src}
                      alt={`${homestay.name} - ảnh ${idx + 1}`}
                      sizes="(max-width: 640px) 50vw, 33vw"
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100 transition-opacity shadow-sm backdrop-blur-xs"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </span>
                  </button>
                ))}
              </div>
            </Card>

            {homestay.nearbyAttractions.length > 0 && (
              <Card
                title="Điểm Tham Quan Lân Cận"
                icon={<Compass className="w-5 h-5 text-[#d4af37]" />}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {homestay.nearbyAttractions.map((at) => {
                    const atMapsUrl = findVerifiedAttractionMapsUrl(at.name);
                    const content = (
                      <>
                        <div className="font-semibold text-sm text-[#1c3d31] inline-flex items-center gap-1.5 min-w-0">
                          <span className="truncate group-hover:text-[#d4af37] transition-colors">
                            {at.name}
                          </span>
                          {atMapsUrl && (
                            <ExternalLink className="w-3.5 h-3.5 text-[#1c3d31]/60 group-hover:text-[#d4af37] shrink-0 transition-colors" />
                          )}
                        </div>
                        {at.distanceKm != null && (
                          <span className="px-2.5 py-1 rounded-full bg-white text-xs font-bold text-[#1c3d31] shrink-0 shadow-xs">
                            ~{Number(at.distanceKm).toFixed(1)} km
                          </span>
                        )}
                      </>
                    );
                    return atMapsUrl ? (
                      <a
                        key={at.id}
                        href={atMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Mở ${at.name} trên Google Maps`}
                        className="group p-4 rounded-xl bg-[#f4efeb]/70 border border-black/5 hover:border-[#d4af37]/60 hover:bg-[#f4efeb] transition-colors flex items-center justify-between gap-3"
                      >
                        {content}
                      </a>
                    ) : (
                      <div
                        key={at.id}
                        className="p-4 rounded-xl bg-[#f4efeb]/70 border border-black/5 flex items-center justify-between gap-3"
                      >
                        {content}
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            <Card
              title="Vị Trí Trên Bản Đồ"
              icon={<MapPin className="w-5 h-5" />}
              right={
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                >
                  Mở Google Maps <ExternalLink className="w-3.5 h-3.5" />
                </a>
              }
            >
              <p className="text-xs text-[#4b5563] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#1c3d31] shrink-0" aria-hidden="true" />
                {address}
              </p>
              <div
                ref={mapSentinelRef}
                className="rounded-xl overflow-hidden border border-black/10"
              >
                {mapMounted ? (
                  <LeafletMap
                    markers={markers}
                    center={[Number(homestay.lat), Number(homestay.lng)]}
                    zoom={13}
                    className="w-full h-64"
                  />
                ) : (
                  <div className="w-full h-64 bg-[#e9e3dc] flex items-center justify-center text-xs text-[#1c3d31]">
                    Đang chuẩn bị bản đồ vị trí...
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <CopyButton
                  text={googleMapsUrl}
                  label="Chép link Map"
                  doneLabel="Đã chép Map!"
                  className={COPY_BTN}
                />
                <CopyButton
                  text={() => window.location.href}
                  label="Chia sẻ trang"
                  doneLabel="Đã chép link!"
                  icon={<Share2 className="w-3.5 h-3.5" />}
                  className={COPY_BTN}
                />
              </div>
            </Card>

            <ReviewsSection homestay={homestay} initialReviews={initialReviews} />
          </div>

          {/* Khung đặt phòng: <1024px nằm ngay sau hero; desktop dính bên phải và luôn vừa khung nhìn */}
          <aside
            id="booking-panel"
            className="order-first lg:order-none lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:sticky lg:top-24 scroll-mt-20"
          >
            <BookingWidget
              homestay={homestay}
              selectedRoomId={selectedRoomId}
              onSelectRoom={setSelectedRoomId}
              initialTodayIso={todayIso}
              checkIn={checkIn}
              checkOut={checkOut}
              onChangeDates={(nextIn, nextOut) => {
                setCheckIn(nextIn);
                setCheckOut(nextOut);
              }}
            />
          </aside>
        </div>

        {(relatedHomestays.length > 0 || relatedBlogs.length > 0) && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14 pt-10 border-t border-black/10 space-y-12">
            {relatedHomestays.length > 0 && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1c3d31]">
                      Homestay Tương Tự Tại {zoneName}
                    </h2>
                    <p className="text-sm text-[#4b5563] mt-1">
                      Gợi ý thêm chỗ nghỉ cùng khu vực {homestay.zoneName} trên ThatSon Trails.
                    </p>
                  </div>
                  <Link
                    href={zonePath(homestay.zoneCode)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                  >
                    Cẩm nang & phòng tại {zoneName} <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {relatedHomestays.map((item) => (
                    <HomestayCard key={item.id} homestay={item} />
                  ))}
                </div>
              </section>
            )}

            {relatedBlogs.length > 0 && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                    Cẩm Nang Du Lịch {zoneName} & An Giang
                  </h2>
                  <Link
                    href="/blog"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                  >
                    Tất cả cẩm nang <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {relatedBlogs.map((post) => (
                    <article key={post.id} className="ag-card overflow-hidden flex flex-col group">
                      <Link
                        href={`/blog/${post.slug}`}
                        className="block relative aspect-[16/10] bg-[#1c3d31]/10 overflow-hidden"
                      >
                        <SafeImage
                          src={getBlogImage(post.slug, post.title)}
                          alt={post.title}
                          sizes="(max-width: 768px) 100vw, 33vw"
                          className="object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </Link>
                      <div className="p-4 flex-1 flex flex-col">
                        <Link href={`/blog/${post.slug}`}>
                          <h3 className="font-serif text-base font-bold text-[#1c3d31] group-hover:text-[#d4af37] transition-colors line-clamp-2 mb-2">
                            {post.title}
                          </h3>
                        </Link>
                        <p className="text-xs text-[#4b5563] line-clamp-2 mb-3">{post.metaDesc}</p>
                        <Link
                          href={`/blog/${post.slug}`}
                          className="mt-auto inline-flex items-center gap-1 text-xs font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                        >
                          Đọc bài viết <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      {/* Thanh CTA cố định cho màn hình < 1024px: luôn đặt phòng được mà không cần cuộn qua đánh giá */}
      <div
        className={clsx(
          "lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur border-t border-black/10 shadow-[0_-8px_24px_rgba(18,42,33,0.12)] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3 transition-transform duration-300",
          panelVisible && "translate-y-full",
        )}
      >
        <div className="leading-tight">
          <div className="text-[11px] text-[#4b5563]">Giá mỗi đêm</div>
          <div className="font-serif text-lg font-bold text-[#1c3d31]">
            {formatVnd(selected?.rt.basePrice ?? (Number.isFinite(minPrice) ? minPrice : null))}
          </div>
        </div>
        <button
          type="button"
          onClick={scrollToBooking}
          className="ag-btn-gold px-6 py-3 text-sm cursor-pointer"
        >
          Đặt phòng ngay
        </button>
      </div>

      <ImageLightbox
        images={lightboxImages}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
        title={homestay.name}
      />

      <SiteFooter />
    </>
  );
}
