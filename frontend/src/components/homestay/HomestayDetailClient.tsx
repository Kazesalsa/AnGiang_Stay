"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import {
  BedDouble,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  ExternalLink,
  MapPin,
  MessageSquare,
  Share2,
  Star,
  User as UserIcon,
  Users,
} from "lucide-react";
import { BookingWidget } from "@/components/homestay/BookingWidget";
import { RoomCalendar } from "@/components/homestay/RoomCalendar";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { LeafletMap, type MapMarkerItem } from "@/components/map/LeafletMap";
import { api } from "@/lib/api";
import {
  addDays,
  buildGoogleMapsUrl,
  copyTextToClipboard,
  formatDateVi,
  formatVnd,
  toIsoDate,
  ZONE_META,
} from "@/lib/format";
import { getHomestayAddress, getHomestayGallery, handleImageFallback } from "@/lib/media";
import { trackEvent } from "@/lib/tracking";
import type { HomestayDetail, Review } from "@/types/api";

interface HomestayDetailClientProps {
  initialHomestay: HomestayDetail;
}

export function HomestayDetailClient({ initialHomestay }: HomestayDetailClientProps) {
  const searchParams = useSearchParams();
  const todayIso = useMemo(() => toIsoDate(new Date()), []);

  const [homestay, setHomestay] = useState<HomestayDetail>(initialHomestay);
  const [checkIn, setCheckIn] = useState(
    searchParams.get("checkIn") || addDays(todayIso, 1)
  );
  const [checkOut, setCheckOut] = useState(
    searchParams.get("checkOut") || addDays(todayIso, 3)
  );

  const firstRoomId = useMemo(() => {
    for (const rt of homestay.roomTypes) {
      const r = rt.rooms.find((x) => x.isActive);
      if (r) return r.id;
    }
    return null;
  }, [homestay.roomTypes]);

  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(firstRoomId);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [sharedCopied, setSharedCopied] = useState(false);
  const [mapUrlCopied, setMapUrlCopied] = useState(false);

  const gallery = useMemo(
    () => getHomestayGallery(homestay.slug || homestay.id),
    [homestay.slug, homestay.id]
  );
  const realAddress = useMemo(
    () => getHomestayAddress(homestay.id, homestay.zoneName),
    [homestay.id, homestay.zoneName]
  );
  const googleMapsUrl = useMemo(
    () => buildGoogleMapsUrl(homestay.lat, homestay.lng),
    [homestay.lat, homestay.lng]
  );

  useEffect(() => {
    trackEvent("product_view", {
      homestayId: homestay.id,
      slug: homestay.slug,
      zoneCode: homestay.zoneCode,
    });
  }, [homestay.id, homestay.slug, homestay.zoneCode]);

  useEffect(() => {
    let active = true;
    api.public
      .homestayBySlug(homestay.slug, { checkIn, checkOut })
      .then((fresh) => {
        if (active && fresh) setHomestay(fresh);
      })
      .catch(() => undefined);

    api.public
      .homestayReviews(homestay.id)
      .then((res) => {
        if (active) setReviews(res.content);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [homestay.slug, homestay.id, checkIn, checkOut]);

  const selectedRoomObj = useMemo(() => {
    for (const rt of homestay.roomTypes) {
      const found = rt.rooms.find((r) => r.id === selectedRoomId);
      if (found) return found;
    }
    return null;
  }, [homestay.roomTypes, selectedRoomId]);

  const miniMapMarkers: MapMarkerItem[] = useMemo(() => {
    const list: MapMarkerItem[] = [
      {
        id: `hs-${homestay.id}`,
        lat: Number(homestay.lat),
        lng: Number(homestay.lng),
        title: homestay.name,
        subtitle: realAddress,
        type: "homestay",
      },
    ];
    for (const at of homestay.nearbyAttractions) {
      list.push({
        id: `at-${at.id}`,
        lat: Number(at.lat),
        lng: Number(at.lng),
        title: at.name,
        subtitle: at.distanceKm != null ? `Cách ~${at.distanceKm} km` : at.zoneName,
        category: at.category,
        type: "attraction",
      });
    }
    return list;
  }, [homestay, realAddress]);

  const handleShare = async () => {
    const ok = await copyTextToClipboard(window.location.href);
    if (ok) {
      setSharedCopied(true);
      setTimeout(() => setSharedCopied(false), 2200);
    }
  };

  const handleCopyGoogleMaps = async () => {
    const ok = await copyTextToClipboard(googleMapsUrl);
    if (ok) {
      setMapUrlCopied(true);
      setTimeout(() => setMapUrlCopied(false), 2200);
    }
  };

  return (
    <>
      <SiteHeader />

      <section className="relative h-[50vh] min-h-[360px] flex items-end bg-[#122a21] overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={gallery[0]}
          alt={homestay.name}
          onError={handleImageFallback}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#122a21] via-[#122a21]/45 to-black/30" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 w-full text-white">
          <nav
            aria-label="Breadcrumb"
            className="text-xs text-white/75 flex items-center gap-2 mb-3 flex-wrap"
          >
            <Link href="/" className="hover:text-[#f0d870]">
              Trang chủ
            </Link>
            <span>/</span>
            <Link href="/homestays" className="hover:text-[#f0d870]">
              Homestay
            </Link>
            <span>/</span>
            <Link
              href={`/homestays?zoneCode=${homestay.zoneCode}`}
              className="hover:text-[#f0d870]"
            >
              {ZONE_META[homestay.zoneCode]?.shortName || homestay.zoneName}
            </Link>
          </nav>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white max-w-4xl">
            {homestay.name}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs sm:text-sm">
            <span className="px-3 py-1 rounded-full bg-[#d4af37] text-[#122a21] font-bold">
              {ZONE_META[homestay.zoneCode]?.shortName || homestay.zoneName}
            </span>
            <span className="inline-flex items-center gap-1.5 text-white/90">
              <MapPin className="w-4 h-4 text-[#f0d870]" />
              {realAddress}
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
      </section>

      <main className="bg-[#f4efeb] py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-8">
            <section className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-5">
              <div className="flex items-center gap-2">
                <BedDouble className="w-5 h-5 text-[#1c3d31]" />
                <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                  Hạng Phòng
                </h2>
              </div>

              <div className="space-y-4">
                {homestay.roomTypes.map((rt) => (
                  <div
                    key={rt.id}
                    className="rounded-2xl border border-black/10 p-5 bg-[#f4efeb]/40 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="font-serif text-lg font-bold text-[#1c3d31]">
                          {rt.name}
                        </h3>
                        <p className="text-xs text-[#6b7280] flex items-center gap-1.5 mt-0.5">
                          <Users className="w-3.5 h-3.5" /> Tối đa {rt.maxGuests} khách
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-lg font-bold text-[#1c3d31]">
                          {formatVnd(rt.basePrice)}
                        </span>
                        <span className="text-xs text-[#6b7280]"> / đêm</span>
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
                        const isPicked = selectedRoomId === room.id;
                        const isAvail = room.available !== false && room.isActive;
                        return (
                          <button
                            key={room.id}
                            type="button"
                            disabled={!room.isActive}
                            onClick={() => setSelectedRoomId(room.id)}
                            className={clsx(
                              "px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer inline-flex items-center gap-1.5",
                              isPicked
                                ? "bg-[#1c3d31] text-[#f0d870] border-[#1c3d31] shadow-sm"
                                : isAvail
                                ? "bg-white text-[#1c3d31] border-emerald-300 hover:border-[#1c3d31]"
                                : "bg-rose-50 text-rose-700 border-rose-200"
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
              </div>
            </section>

            <RoomCalendar
              roomId={selectedRoomId}
              roomLabel={selectedRoomObj?.roomCode}
              checkIn={checkIn}
              checkOut={checkOut}
              onSelectDate={(iso) => {
                setCheckIn(iso);
                setCheckOut(addDays(iso, 2));
              }}
            />

            <section className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm">
              <h2 className="font-serif text-2xl font-bold text-[#1c3d31] mb-4">
                Hình Ảnh Không Gian
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {gallery.map((src, idx) => (
                  <div
                    key={idx}
                    className="aspect-[4/3] rounded-xl overflow-hidden bg-[#f4efeb]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`${homestay.name} - ảnh ${idx + 1}`}
                      loading="lazy"
                      onError={handleImageFallback}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                ))}
              </div>
            </section>

            {homestay.nearbyAttractions.length > 0 && (
              <section className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm">
                <div className="flex items-center gap-2 mb-4">
                  <Compass className="w-5 h-5 text-[#d4af37]" />
                  <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                    Điểm Tham Quan Lân Cận
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {homestay.nearbyAttractions.map((at) => (
                    <div
                      key={at.id}
                      className="p-4 rounded-xl bg-[#f4efeb]/70 border border-black/5 flex items-center justify-between gap-3"
                    >
                      <div className="font-semibold text-sm text-[#1c3d31]">{at.name}</div>
                      {at.distanceKm != null && (
                        <span className="px-2.5 py-1 rounded-full bg-white text-xs font-bold text-[#1c3d31] shrink-0 shadow-xs">
                          ~{Number(at.distanceKm).toFixed(1)} km
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-[#1c3d31]" />
                  <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                    Đánh Giá Của Khách Hàng
                  </h2>
                </div>
                {homestay.reviewCount > 0 && (
                  <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1c3d31]">
                    <Star className="w-4 h-4 fill-[#d4af37] text-[#d4af37]" />
                    {Number(homestay.avgRating || 0).toFixed(1)} / 5 ({homestay.reviewCount})
                  </div>
                )}
              </div>

              {reviews.length === 0 ? (
                <p className="text-sm text-[#6b7280]">
                  Chưa có đánh giá nào — đánh giá chỉ được gửi từ khách đã lưu trú và hoàn tất đơn thực tế.
                </p>
              ) : (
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
                            <div className="text-sm font-bold text-[#1c3d31]">
                              {rv.reviewerName}
                            </div>
                            <div className="text-xs text-[#6b7280]">
                              {formatDateVi(rv.createdAt)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 text-[#d4af37]">
                          {Array.from({ length: rv.rating }).map((_, idx) => (
                            <Star key={idx} className="w-3.5 h-3.5 fill-[#d4af37]" />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-[#2c2c2c] leading-relaxed">{rv.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            <BookingWidget
              homestay={homestay}
              selectedRoomId={selectedRoomId}
              onSelectRoom={setSelectedRoomId}
              checkIn={checkIn}
              checkOut={checkOut}
              onChangeDates={(nextIn, nextOut) => {
                setCheckIn(nextIn);
                setCheckOut(nextOut);
              }}
            />

            <div className="bg-white rounded-2xl p-5 border border-black/5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-base font-bold text-[#1c3d31]">
                  Vị Trí Trên Bản Đồ
                </h3>
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                >
                  Mở Google Maps <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <p className="text-xs text-[#6b7280] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#1c3d31] shrink-0" />
                <span>{realAddress}</span>
              </p>
              <div className="rounded-xl overflow-hidden border border-black/10">
                <LeafletMap
                  markers={miniMapMarkers}
                  center={[Number(homestay.lat), Number(homestay.lng)]}
                  zoom={13}
                  className="w-full h-56"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyGoogleMaps}
                  className="py-2.5 px-3 rounded-xl border border-[#1c3d31]/20 text-xs font-semibold text-[#1c3d31] hover:bg-[#f4efeb] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {mapUrlCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Đã chép Map!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Chép link Map</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="py-2.5 px-3 rounded-xl border border-[#1c3d31]/20 text-xs font-semibold text-[#1c3d31] hover:bg-[#f4efeb] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {sharedCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Đã chép link!</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Chia sẻ trang</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
