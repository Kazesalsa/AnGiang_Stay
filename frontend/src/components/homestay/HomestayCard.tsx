"use client";

import Link from "next/link";
import { ArrowRight, MapPin, Star, Users } from "lucide-react";
import { formatVnd, ZONE_META } from "@/lib/format";
import { getHomestayImage } from "@/lib/media";
import type { HomestaySummary } from "@/types/api";

interface HomestayCardProps {
  homestay: HomestaySummary;
  querySuffix?: string;
}

export function HomestayCard({ homestay, querySuffix = "" }: HomestayCardProps) {
  const imageSrc = getHomestayImage(homestay.slug || homestay.id);
  const zoneShort = ZONE_META[homestay.zoneCode]?.shortName || homestay.zoneName;
  const href = `/homestays/${homestay.slug}${querySuffix}`;

  return (
    <article className="ag-card overflow-hidden flex flex-col group">
      {/* Photo + Floating Gold Zone Pill */}
      <Link href={href} className="relative block aspect-[16/10] overflow-hidden bg-[#1c3d31]/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageSrc}
          alt={homestay.name}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#d4af37] text-[#122a21] text-xs font-bold shadow-sm">
          {zoneShort}
        </span>
        {homestay.availableRoomCount != null && (
          <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-[#122a21]/85 text-[#f0d870] text-[11px] font-semibold backdrop-blur-sm">
            Còn {homestay.availableRoomCount} phòng
          </span>
        )}
      </Link>

      {/* Body */}
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs text-[#6b7280] mb-2">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="w-3.5 h-3.5 text-[#1c3d31] shrink-0" />
            <span className="truncate">{homestay.zoneName}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#1c3d31] shrink-0">
            <Star className="w-3.5 h-3.5 fill-[#d4af37] text-[#d4af37]" />
            {Number(homestay.avgRating || 0).toFixed(1)}
            <span className="text-[#6b7280] font-normal">({homestay.reviewCount})</span>
          </span>
        </div>

        <Link href={href} className="group/title">
          <h3 className="font-serif text-lg font-bold text-[#1c3d31] group-hover/title:text-[#d4af37] transition-colors line-clamp-2 mb-2">
            {homestay.name}
          </h3>
        </Link>

        <div className="flex items-center gap-3 text-xs text-[#6b7280] mb-4">
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5" />
            Tối đa {homestay.maxGuests || 4} khách
          </span>
          <span>•</span>
          <span>{homestay.totalActiveRooms} phòng hoạt động</span>
        </div>

        {/* Footer price + link */}
        <div className="mt-auto pt-3.5 border-t border-black/5 flex items-end justify-between gap-2">
          <div>
            <span className="block text-[11px] text-[#6b7280]">Giá chỉ từ</span>
            <span className="text-base font-bold text-[#1c3d31]">
              {formatVnd(homestay.minBasePrice)}
              <span className="text-xs font-normal text-[#6b7280]"> / đêm</span>
            </span>
          </div>
          <Link
            href={href}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1c3d31] hover:text-[#d4af37] transition-colors"
          >
            Xem phòng
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
