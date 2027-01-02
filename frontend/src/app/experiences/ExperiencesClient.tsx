"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, Loader2, MapPin, Search } from "lucide-react";
import { VoucherStrip } from "@/components/home/VoucherStrip";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Reveal } from "@/components/ui/Reveal";
import { SafeImage } from "@/components/ui/SafeImage";
import { api } from "@/lib/api";
import { formatVnd, ZONE_META } from "@/lib/format";
import { getExperienceImage } from "@/lib/media";
import { ALL_ZONE_SEO_PROFILES, zonePath } from "@/lib/seo";
import type { Experience, Voucher, ZoneCode } from "@/types/api";

const ZONES: [ZoneCode | "", string][] = [
  ["", "Tất cả An Giang"],
  ...(Object.keys(ZONE_META) as ZoneCode[]).map((code): [ZoneCode, string] => [
    code,
    ZONE_META[code].shortName,
  ]),
];
type ExpSort = "" | "price_asc" | "price_desc";

export function ExperiencesClient({
  initialItems = [],
  initialLoaded = false,
  initialVouchers = [],
  initialZoneCode = "",
}: {
  initialItems?: Experience[];
  initialLoaded?: boolean;
  initialVouchers?: Voucher[];
  initialZoneCode?: ZoneCode | "";
}) {
  const [zoneCode, setZoneCode] = useState<ZoneCode | "">(initialZoneCode);
  const [keyword, setKeyword] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");
  const [sort, setSort] = useState<ExpSort>("");
  const [items, setItems] = useState<Experience[]>(initialItems);
  const [vouchers, setVouchers] = useState<Voucher[]>(initialVouchers);
  const hasInitial = initialLoaded || initialItems.length > 0;
  const [loading, setLoading] = useState(!hasInitial);
  const skipNextFetchRef = useRef(hasInitial);
  const prevInitialZoneRef = useRef(initialZoneCode);

  // Đồng bộ lại state khi điều hướng qua Link/Back/Forward sang /experiences khác
  useEffect(() => {
    if (prevInitialZoneRef.current === initialZoneCode) return;
    prevInitialZoneRef.current = initialZoneCode;
    skipNextFetchRef.current = hasInitial;
    setZoneCode(initialZoneCode);
    setKeyword("");
    setDebouncedKeyword("");
    setItems(initialItems);
    setLoading(!hasInitial);
  }, [initialZoneCode, initialItems, hasInitial]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword.trim()), 300);
    return () => clearTimeout(t);
  }, [keyword]);

  useEffect(() => {
    if (initialVouchers.length > 0) return;
    let active = true;
    api.public
      .vouchers()
      .then((v) => active && setVouchers(v))
      .catch(() => active && setVouchers([]));
    return () => {
      active = false;
    };
  }, [initialVouchers.length]);

  useEffect(() => {
    if (skipNextFetchRef.current && zoneCode === initialZoneCode && !debouncedKeyword) {
      skipNextFetchRef.current = false;
      return;
    }
    let active = true;
    setLoading(true);
    api.public
      .experiences({ zoneCode: zoneCode || undefined, keyword: debouncedKeyword || undefined })
      .then((res) => active && setItems(res))
      .catch(() => active && setItems([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [zoneCode, debouncedKeyword, initialZoneCode]);

  const sortedItems = useMemo(() => {
    if (!sort) return items;
    return [...items].sort((a, b) =>
      sort === "price_asc" ? a.price - b.price : b.price - a.price,
    );
  }, [items, sort]);

  return (
    <>
      <SiteHeader />
      <section className="bg-[#1c3d31] pt-32 pb-12 px-4 text-center text-white">
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">
          {zoneCode
            ? `Trải Nghiệm Bản Địa Tại ${ZONE_META[zoneCode].shortName}`
            : "Trải Nghiệm Du Lịch Cùng Người Bản Địa"}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-white/80 max-w-2xl mx-auto">
          Chèo xuồng rừng tràm Trà Sư, săn mây Thiên Cấm Sơn, dệt thổ cẩm Làng Chăm, thưởng thức
          gà đốt Ô Thum và chợ nổi Long Xuyên.
        </p>
      </section>

      <section className="bg-white border-b border-black/5 sticky top-20 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {ZONES.map(([code, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setZoneCode(code)}
                className={clsx(
                  "px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold border transition-all cursor-pointer",
                  zoneCode === code
                    ? "bg-[#1c3d31] text-white border-[#1c3d31]"
                    : "bg-white text-[#2c2c2c] border-black/10 hover:border-[#1c3d31]",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 min-w-0 md:w-64">
              <Search className="w-4 h-4 text-[#4b5563] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                aria-label="Tìm kiếm trải nghiệm"
                placeholder="Tìm trải nghiệm..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-full bg-[#f4efeb]/70 border border-black/10 text-sm focus:outline-none focus:border-[#1c3d31]"
              />
            </div>
            <select
              aria-label="Sắp xếp trải nghiệm"
              value={sort}
              onChange={(e) => setSort(e.target.value as ExpSort)}
              className="px-3.5 py-2 rounded-full bg-[#f4efeb]/70 border border-black/10 text-xs font-semibold text-[#1c3d31] focus:outline-none focus:border-[#1c3d31] cursor-pointer"
            >
              <option value="">Sắp xếp: Mặc định</option>
              <option value="price_asc">Giá thấp → cao</option>
              <option value="price_desc">Giá cao → thấp</option>
            </select>
          </div>
        </div>
      </section>

      <main className="flex-1 bg-[#f4efeb] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {loading ? (
            <div className="py-20 flex flex-col items-center gap-3 text-[#1c3d31]">
              <Loader2 className="w-8 h-8 animate-spin" />
              <span className="text-sm font-medium">Đang tải trải nghiệm...</span>
            </div>
          ) : sortedItems.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-black/5 shadow-sm">
              <p className="font-serif text-xl font-bold text-[#1c3d31]">
                Không tìm thấy trải nghiệm phù hợp
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {sortedItems.map((exp, idx) => (
                <Reveal key={exp.id} index={idx}>
                  <article className="ag-card overflow-hidden flex flex-col h-full group">
                    <div className="aspect-[16/10] overflow-hidden relative bg-[#1c3d31]/10">
                      <SafeImage
                        src={getExperienceImage(exp.id, exp.name)}
                        alt={exp.name}
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <Link
                        href={zonePath(exp.zoneCode)}
                        className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#d4af37] text-[#122a21] text-xs font-bold hover:bg-[#f0d870] transition-colors"
                      >
                        {ZONE_META[exp.zoneCode]?.shortName || exp.zoneName}
                      </Link>
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <h2 className="font-serif text-lg font-bold text-[#1c3d31] mb-1">
                        {exp.name}
                      </h2>
                      <p className="text-xs text-[#4b5563] mb-4">Đối tác: {exp.partnerName}</p>
                      <div className="mt-auto pt-3.5 border-t border-black/5 flex items-center justify-between gap-2">
                        <span className="text-base font-bold text-[#1c3d31]">
                          {formatVnd(exp.price)}
                          <span className="text-xs font-normal text-[#4b5563]"> / khách</span>
                        </span>
                        <Link
                          href={`/homestays?zoneCode=${exp.zoneCode}`}
                          className="ag-btn-forest px-4 py-2 text-xs inline-flex items-center gap-1"
                        >
                          Chọn Homestay <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          )}

          <VoucherStrip vouchers={vouchers} title="Voucher Ưu Đãi Đang Mở" />

          <section
            aria-label="Cẩm nang 4 phân khu An Giang"
            className="pt-8 border-t border-black/10 space-y-4"
          >
            <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
              Xem Homestay & Lịch Trình Theo Phân Khu
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {ALL_ZONE_SEO_PROFILES.map((z) => (
                <Link
                  key={z.slug}
                  href={`/khu-vuc/${z.slug}`}
                  className="bg-white rounded-2xl p-4 border border-black/5 shadow-xs hover:border-[#1c3d31]/30 transition-all flex items-center justify-between gap-2"
                >
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-[#1c3d31]">
                    <MapPin className="w-4 h-4 text-[#d4af37] shrink-0" />
                    {z.name}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#1c3d31] shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
