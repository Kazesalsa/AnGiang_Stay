"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import { ArrowRight, Loader2, Search } from "lucide-react";
import { VoucherStrip } from "@/components/home/VoucherStrip";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Reveal } from "@/components/ui/Reveal";
import { SafeImage } from "@/components/ui/SafeImage";
import { api } from "@/lib/api";
import { formatVnd, ZONE_META } from "@/lib/format";
import { getExperienceImage } from "@/lib/media";
import type { Experience, Voucher, ZoneCode } from "@/types/api";

const VALID_ZONES = new Set<string>(Object.keys(ZONE_META));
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
  initialVouchers = [],
}: {
  initialItems?: Experience[];
  initialVouchers?: Voucher[];
}) {
  const searchParams = useSearchParams();
  const [zoneCode, setZoneCode] = useState<ZoneCode | "">(() => {
    const raw = (searchParams.get("zoneCode") || searchParams.get("zone") || "").toUpperCase();
    return VALID_ZONES.has(raw) ? (raw as ZoneCode) : "";
  });
  const [keyword, setKeyword] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");
  const [sort, setSort] = useState<ExpSort>("");
  const [items, setItems] = useState<Experience[]>(initialItems);
  const [vouchers, setVouchers] = useState<Voucher[]>(initialVouchers);
  const hasInitial = initialItems.length > 0;
  const [loading, setLoading] = useState(!hasInitial);
  const skippedFirstRef = useRef(false);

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
    if (!skippedFirstRef.current && hasInitial && !zoneCode && !debouncedKeyword) {
      skippedFirstRef.current = true;
      return;
    }
    skippedFirstRef.current = true;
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
  }, [zoneCode, debouncedKeyword, hasInitial]);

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
          Trải Nghiệm Du Lịch Cùng Người Bản Địa
        </h1>
        <p className="mt-3 text-sm sm:text-base text-white/80 max-w-2xl mx-auto">
          Chèo xuồng rừng tràm, săn mây Thiên Cấm Sơn, thưởng thức ẩm thực Khmer và chợ nổi Long
          Xuyên.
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
              <Search className="w-4 h-4 text-[#6b7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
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
                      <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#d4af37] text-[#122a21] text-xs font-bold">
                        {ZONE_META[exp.zoneCode]?.shortName || exp.zoneName}
                      </span>
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <h2 className="font-serif text-lg font-bold text-[#1c3d31] mb-4">
                        {exp.name}
                      </h2>
                      <div className="mt-auto pt-3.5 border-t border-black/5 flex items-center justify-between gap-2">
                        <span className="text-base font-bold text-[#1c3d31]">
                          {formatVnd(exp.price)}
                          <span className="text-xs font-normal text-[#6b7280]"> / khách</span>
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
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
