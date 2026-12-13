"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import {
  BedDouble,
  CheckCircle2,
  Compass,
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
import { FALLBACK_REVIEWS } from "@/lib/fallback-data";
import { addDays, formatDateVi, formatVnd, toIsoDate, ZONE_META } from "@/lib/format";
import { getHomestayGallery } from "@/lib/media";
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
  const [reviews, setReviews] = useState<Review[]>(FALLBACK_REVIEWS);
  const [sharedCopied, setSharedCopied] = useState(false);

  const gallery = useMemo(
    () => getHomestayGallery(homestay.slug || homestay.id),
    [homestay.slug, homestay.id]
  );

  // Ghi nhận sự kiện product_view cho phễu chuyển đổi 5 bước
  useEffect(() => {
    trackEvent("product_view", {
      homestayId: homestay.id,
      slug: homestay.slug,
      zoneCode: homestay.zoneCode,
    });
  }, [homestay.id, homestay.slug, homestay.zoneCode]);

  // Refresh availability khi đổi ngày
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
        if (active && res.content.length > 0) setReviews(res.content);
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
        subtitle: homestay.zoneName,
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
  }, [homestay]);

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => undefined);
    setSharedCopied(true);
    setTimeout(() => setSharedCopied(false), 2000);
  };

  return (
    <>
      <SiteHeader />

      {/* Full-bleed Scenic Hero */}
      <section className="relative h-[54vh] min-h-[380px] flex items-end bg-[#122a21] overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={gallery[0]}
          alt={homestay.name}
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
              {homestay.zoneName}
            </span>
            <span className="inline-flex items-center gap-1 text-[#f0d870] font-semibold">
              <Star className="w-4 h-4 fill-[#f0d870]" />
              {Number(homestay.avgRating || 0).toFixed(1)}/5 ({homestay.reviewCount} đánh giá)
            </span>
            <span className="inline-flex items-center gap-1 text-white/80">
              <UserIcon className="w-4 h-4" />
              Chủ nhà: {homestay.hostName}
            </span>
          </div>
        </div>
      </section>

      {/* Main 2-Column Layout on Warm Sand */}
      <main className="bg-[#f4efeb] py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 2/3 Column */}
          <div className="lg:col-span-8 space-y-8">
            {/* Hạng phòng & Chọn phòng vật lý */}
            <section className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-5">
              <div className="flex items-center gap-2">
                <BedDouble className="w-5 h-5 text-[#1c3d31]" />
                <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                  Danh Sách Hạng Phòng & Phòng Vật Lý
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
                        <span className="text-xs text-[#6b7280]"> / đêm gốc</span>
                      </div>
                    </div>

                    {rt.amenities && (
                      <div className="flex flex-wrap gap-1.5">
                        {rt.amenities.split(",").map((am) => (
                          <span
                            key={am.trim()}
                            className="px-2.5 py-1 rounded-full bg-white border border-black/5 text-[11px] text-[#2c2c2c]"
                          >
                            {am.trim()}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Các phòng vật lý thuộc hạng phòng */}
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
                            {room.available === false && " (Kín ngày chọn)"}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Lịch phòng real-time chống trùng lịch */}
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

            {/* Thư viện ảnh 3 cột */}
            <section className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                  Không Gian & Thư Viện Ảnh
                </h2>
                <span className="text-xs px-3 py-1 rounded-full bg-[#f4efeb] text-[#1c3d31] font-semibold">
                  {gallery.length} ảnh
                </span>
              </div>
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
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Điểm tham quan lân cận (Haversine) */}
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
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#d4af37]">
                          {at.category}
                        </span>
                        <div className="font-semibold text-sm text-[#1c3d31]">{at.name}</div>
                      </div>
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

            {/* Đánh giá từ khách lưu trú */}
            <section className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-[#1c3d31]" />
                  <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                    Đánh Giá Của Khách Hàng
                  </h2>
                </div>
                <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1c3d31]">
                  <Star className="w-4 h-4 fill-[#d4af37] text-[#d4af37]" />
                  {Number(homestay.avgRating || 0).toFixed(1)} / 5 ({reviews.length} nhận xét)
                </div>
              </div>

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
                          <div className="text-[11px] text-[#6b7280]">
                            Đơn xác thực • {formatDateVi(rv.createdAt)}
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
              <p className="text-xs text-[#6b7280]">
                Chỉ khách đã hoàn thành lưu trú (COMPLETED) mới có thể gửi đánh giá trong mục{" "}
                <Link href="/account" className="font-semibold text-[#1c3d31] underline">
                  Đơn của tôi
                </Link>
                .
              </p>
            </section>
          </div>

          {/* Right 1/3 Sticky Sidebar */}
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

            {/* Mini-map Chỉ Đường */}
            <div className="bg-white rounded-2xl p-5 border border-black/5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-base font-bold text-[#1c3d31]">
                  Bản Đồ Vị Trí GPS
                </h3>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${homestay.lat},${homestay.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                >
                  Google Maps <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <div className="rounded-xl overflow-hidden border border-black/10">
                <LeafletMap
                  markers={miniMapMarkers}
                  center={[Number(homestay.lat), Number(homestay.lng)]}
                  zoom={13}
                  className="w-full h-56"
                />
              </div>
              <button
                type="button"
                onClick={handleShare}
                className="w-full py-2.5 rounded-xl border border-[#1c3d31]/20 text-xs font-semibold text-[#1c3d31] hover:bg-[#f4efeb] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                {sharedCopied ? "Đã sao chép link chia sẻ!" : "Chia sẻ Homestay này"}
              </button>
            </div>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
