"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Images, MapPin, Star, Users } from "lucide-react";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import { SafeImage } from "@/components/ui/SafeImage";
import { formatVnd, ZONE_META } from "@/lib/format";
import {
  DEFAULT_FALLBACK_IMAGE,
  getHomestayAddress,
  getHomestayGallery,
  getHomestayImage,
} from "@/lib/media";
import type { HomestaySummary } from "@/types/api";

export function HomestayCard({
  homestay,
  querySuffix = "",
}: {
  homestay: HomestaySummary;
  querySuffix?: string;
}) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const zoneShort = ZONE_META[homestay.zoneCode]?.shortName || homestay.zoneName;
  const address = getHomestayAddress(homestay, homestay.zoneName);
  const gallery = useMemo(() => getHomestayGallery(homestay), [homestay]);
  const href = `/homestays/${homestay.slug}${querySuffix}`;

  return (
    <article className="ag-card overflow-hidden flex flex-col group">
      <div className="relative aspect-[16/10] overflow-hidden bg-[#1c3d31]/10">
        <Link href={href} className="block relative w-full h-full">
          <SafeImage
            src={getHomestayImage(homestay) || DEFAULT_FALLBACK_IMAGE}
            alt={homestay.name}
            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
          <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#d4af37] text-[#122a21] text-xs font-bold shadow-sm">
            {zoneShort}
          </span>
          {homestay.availableRoomCount != null && (
            <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-[#122a21]/85 text-[#f0d870] text-xs font-semibold backdrop-blur-sm">
              Còn {homestay.availableRoomCount} phòng
            </span>
          )}
        </Link>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setLightboxIndex(0);
          }}
          aria-label={`Xem ${gallery.length} ảnh của ${homestay.name}`}
          className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/65 hover:bg-black/85 text-white text-xs font-semibold backdrop-blur-sm border border-white/15 transition-colors cursor-pointer"
        >
          <Images className="w-3.5 h-3.5 text-[#f0d870]" />
          <span>{gallery.length} ảnh</span>
        </button>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs text-[#4b5563] mb-2">
          <span className="inline-flex items-center gap-1 truncate" title={address}>
            <MapPin className="w-3.5 h-3.5 text-[#1c3d31] shrink-0" aria-hidden="true" />
            <span className="truncate">{address}</span>
          </span>
          {homestay.reviewCount > 0 ? (
            <span className="inline-flex items-center gap-1 font-semibold text-[#1c3d31] shrink-0">
              <Star className="w-3.5 h-3.5 fill-[#d4af37] text-[#d4af37]" aria-hidden="true" />
              {Number(homestay.avgRating || 0).toFixed(1)}
              <span className="text-[#4b5563] font-normal">({homestay.reviewCount})</span>
            </span>
          ) : (
            <span className="text-xs text-[#4b5563] shrink-0">Chưa có ĐG</span>
          )}
        </div>
        <Link href={href} className="group/title">
          <h3 className="font-serif text-lg font-bold text-[#1c3d31] group-hover/title:text-[#d4af37] transition-colors line-clamp-2 mb-2">
            {homestay.name}
          </h3>
        </Link>
        <div className="flex items-center gap-1.5 text-xs text-[#4b5563] mb-4">
          <Users className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Tối đa {homestay.maxGuests || 4} khách</span>
        </div>
        <div className="mt-auto pt-3.5 border-t border-black/5 flex items-center justify-between gap-2">
          <span className="text-base font-bold text-[#1c3d31]">
            {formatVnd(homestay.minBasePrice)}
            <span className="text-xs font-normal text-[#4b5563]"> / đêm</span>
          </span>
          <Link
            href={href}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1c3d31] hover:text-[#d4af37] transition-colors"
          >
            Xem phòng
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>

      <ImageLightbox
        images={gallery}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
        title={homestay.name}
      />
    </article>
  );
}
