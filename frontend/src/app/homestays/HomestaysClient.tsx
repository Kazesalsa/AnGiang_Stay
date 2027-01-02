"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  ArrowRight,
  Filter,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { HomestayCard } from "@/components/homestay/HomestayCard";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { DateFieldVi } from "@/components/ui/DateFieldVi";
import { Pagination } from "@/components/ui/Pagination";
import { Reveal } from "@/components/ui/Reveal";
import { SafeImage } from "@/components/ui/SafeImage";
import { api } from "@/lib/api";
import { addDays, toIsoDate, ZONE_META } from "@/lib/format";
import { ALL_AN_GIANG_BANNER, ZONE_IMAGES } from "@/lib/media";
import { ALL_ZONE_SEO_PROFILES } from "@/lib/seo";
import type { HomestaySummary, ZoneCode } from "@/types/api";

const PAGE_SIZE = 9;
export type PriceRangeKey = "" | "UNDER_500K" | "500K_TO_750K" | "750K_TO_1M" | "FROM_1M";
export type SortKey = "" | "rating_desc" | "price_asc" | "price_desc" | "reviews_desc";
export interface HomestayFilters {
  zoneCode: ZoneCode | "";
  keyword: string;
  checkIn: string;
  checkOut: string;
  guests: string;
  priceRange: PriceRangeKey;
  sort: SortKey;
}
const EMPTY_FILTERS: HomestayFilters = {
  zoneCode: "",
  keyword: "",
  checkIn: "",
  checkOut: "",
  guests: "",
  priceRange: "",
  sort: "",
};
const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "", label: "Đánh giá cao nhất" },
  { key: "price_asc", label: "Giá thấp → cao" },
  { key: "price_desc", label: "Giá cao → thấp" },
  { key: "reviews_desc", label: "Nhiều đánh giá nhất" },
];

const ZONE_OPTIONS: [ZoneCode | "", string][] = [
  ["", "Tất cả An Giang"],
  ["CHAU_DOC", "Châu Đốc — Núi Sam"],
  ["TINH_BIEN", "Tịnh Biên — Trà Sư"],
  ["TRI_TON", "Tri Tôn — Hồ Tà Pạ"],
  ["LONG_XUYEN", "Long Xuyên — Cù Lao"],
];
const PRICE_RANGES: { key: PriceRangeKey; label: string; minPrice?: number; maxPrice?: number }[] =
  [
    { key: "", label: "Mọi mức giá / đêm" },
    { key: "UNDER_500K", label: "Dưới 500k / đêm", maxPrice: 499999 },
    { key: "500K_TO_750K", label: "500k – dưới 750k / đêm", minPrice: 500000, maxPrice: 749999 },
    { key: "750K_TO_1M", label: "750k – dưới 1 triệu / đêm", minPrice: 750000, maxPrice: 999999 },
    { key: "FROM_1M", label: "Từ 1 triệu / đêm", minPrice: 1000000 },
  ];
const INPUT_CLS =
  "w-full px-3 py-2 rounded-xl bg-[#f4efeb]/70 border border-black/10 text-sm font-medium text-[#1c3d31] focus:outline-none focus:border-[#1c3d31]";

function Field({
  id,
  label,
  icon: Icon,
  className,
  children,
}: {
  id: string;
  label: string;
  icon: React.ElementType;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#1c3d31] mb-1"
      >
        <Icon className="w-3.5 h-3.5 text-[#1c3d31]" />
        {label}
      </label>
      {children}
    </div>
  );
}

export function HomestaysClient({
  initialItems = [],
  initialTotal = 0,
  initialLoaded = false,
  initialFilters = EMPTY_FILTERS,
  initialTodayIso,
}: {
  initialItems?: HomestaySummary[];
  initialTotal?: number;
  initialLoaded?: boolean;
  initialFilters?: HomestayFilters;
  initialTodayIso?: string;
}) {
  const router = useRouter();
  const [todayIso] = useState(() => initialTodayIso || toIsoDate(new Date()));
  const [filters, setFilters] = useState<HomestayFilters>(initialFilters);
  const { zoneCode, keyword, checkIn, checkOut, guests, priceRange, sort } = filters;
  const [debouncedKeyword, setDebouncedKeyword] = useState(keyword);
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<HomestaySummary[]>(initialItems);
  const [totalElements, setTotalElements] = useState(initialTotal);
  const hasInitial = initialLoaded || initialItems.length > 0;
  const [loading, setLoading] = useState(!hasInitial);
  const skipNextFetchRef = useRef(hasInitial);
  const initialKey = JSON.stringify(initialFilters);
  const prevInitialKeyRef = useRef(initialKey);
  const currentFiltersKeyRef = useRef(JSON.stringify(filters));
  currentFiltersKeyRef.current = JSON.stringify(filters);

  // Đồng bộ lại state khi điều hướng qua Link/Back/Forward sang URL /homestays khác (VD: bấm lại menu Homestay)
  useEffect(() => {
    if (prevInitialKeyRef.current === initialKey) return;
    prevInitialKeyRef.current = initialKey;
    if (currentFiltersKeyRef.current === initialKey) return;
    skipNextFetchRef.current = hasInitial;
    setFilters(initialFilters);
    setDebouncedKeyword(initialFilters.keyword.trim());
    setPage(0);
    setItems(initialItems);
    setTotalElements(initialTotal);
    setLoading(!hasInitial);
  }, [initialKey, initialFilters, initialItems, initialTotal, hasInitial]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword.trim()), 300);
    return () => clearTimeout(t);
  }, [keyword]);

  const syncUrl = useCallback(
    (next: HomestayFilters) => {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries({ ...next, keyword: next.keyword.trim() }))
        if (v) params.set(k, v);
      const qs = params.toString();
      router.replace(qs ? `/homestays?${qs}` : "/homestays", { scroll: false });
    },
    [router],
  );

  const hasActiveFilter = Boolean(
    zoneCode || keyword.trim() || checkIn || checkOut || guests || priceRange || sort,
  );

  useEffect(() => {
    if (skipNextFetchRef.current && page === 0) {
      skipNextFetchRef.current = false;
      return;
    }
    let active = true;
    setLoading(true);
    const price = PRICE_RANGES.find((o) => o.key === priceRange);
    const validDates = Boolean(checkIn && checkOut && checkOut > checkIn);
    api.public
      .homestays({
        zoneCode: zoneCode || undefined,
        keyword: debouncedKeyword || undefined,
        checkIn: validDates ? checkIn : undefined,
        checkOut: validDates ? checkOut : undefined,
        guests: guests ? Number(guests) : undefined,
        minPrice: price?.minPrice,
        maxPrice: price?.maxPrice,
        sort: sort || undefined,
        page,
        size: PAGE_SIZE,
      })
      .then((res) => {
        if (!active) return;
        setItems(res.content);
        setTotalElements(res.totalElements);
      })
      .catch(() => {
        if (!active) return;
        setItems([]);
        setTotalElements(0);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [
    zoneCode,
    debouncedKeyword,
    checkIn,
    checkOut,
    guests,
    priceRange,
    sort,
    page,
  ]);

  const update = (patch: Partial<HomestayFilters>, sync = false) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    setPage(0);
    if (sync) syncUrl(next);
  };
  const onCheckIn = (nextIn: string) => {
    if (!nextIn) return update({ checkIn: "", checkOut: "" });
    const safeIn = nextIn < todayIso ? todayIso : nextIn;
    update({
      checkIn: safeIn,
      checkOut: !checkOut || checkOut <= safeIn ? addDays(safeIn, 1) : checkOut,
    });
  };
  const onCheckOut = (nextOut: string) => {
    if (!nextOut) return update(checkIn ? {} : { checkOut: "" });
    const baseIn = checkIn || todayIso;
    const minOut = addDays(baseIn, 1);
    update({ checkIn: baseIn, checkOut: nextOut < minOut ? minOut : nextOut });
  };

  const reset = () => {
    setFilters(EMPTY_FILTERS);
    setPage(0);
    router.replace("/homestays", { scroll: false });
  };
  const zone = zoneCode ? ZONE_META[zoneCode] : null;
  const bannerSrc = zoneCode ? ZONE_IMAGES[zoneCode] : ALL_AN_GIANG_BANNER;
  const querySuffix =
    checkIn && checkOut && checkOut > checkIn ? `?checkIn=${checkIn}&checkOut=${checkOut}` : "";

  return (
    <>
      <SiteHeader />
      <section className="relative h-[300px] sm:h-[320px] flex items-center justify-center overflow-hidden bg-[#122a21] pt-16 pb-10 px-4 text-center text-white">
        <SafeImage
          key={bannerSrc}
          src={bannerSrc}
          alt={zone ? zone.label : "Toàn cảnh du lịch An Giang"}
          priority
          fetchPriority="high"
          sizes="100vw"
          className="object-cover transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#122a21]/80 via-[#1c3d31]/72 to-[#122a21]/88" />
        <div className="relative z-10 max-w-3xl mx-auto">
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-white drop-shadow-sm">
            {zone ? `Homestay ${zone.label}` : "Homestay Tại An Giang"}
          </h1>
          <p className="mt-2 text-sm text-white/85 max-w-2xl mx-auto">
            {zone
              ? zone.tagline
              : "Chọn lọc homestay tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên — lịch phòng trống real-time, thanh toán PayOS VietQR."}
          </p>
        </div>
      </section>

      <main className="flex-1 bg-[#f4efeb] pb-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <section
            aria-label="Bộ lọc tìm kiếm Homestay"
            className="relative z-30 -mt-10 bg-white rounded-2xl border border-[#1c3d31]/10 shadow-[0_14px_36px_rgba(18,42,33,0.12)] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/5">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {ZONE_OPTIONS.map(([code, label]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => update({ zoneCode: code }, true)}
                    className={clsx(
                      "px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer border",
                      zoneCode === code
                        ? "bg-[#1c3d31] text-white border-[#1c3d31] shadow-sm"
                        : "bg-[#f4efeb]/50 text-[#2c2c2c] border-black/10 hover:border-[#1c3d31]",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={reset}
                disabled={!hasActiveFilter}
                className={clsx(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors",
                  hasActiveFilter
                    ? "text-rose-700 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                    : "text-[#6b7280]/50 bg-black/[0.03] cursor-not-allowed",
                )}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Xóa lọc
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(0);
                syncUrl(filters);
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
            >
              <Field
                id="hs-keyword"
                label="Tên homestay / địa danh"
                icon={Search}
                className="sm:col-span-2 lg:col-span-3"
              >
                <div className="relative">
                  <Search className="w-4 h-4 text-[#4b5563] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="hs-keyword"
                    type="text"
                    placeholder="VD: Trà Sư, Núi Sam, Tà Pạ..."
                    value={keyword}
                    onChange={(e) => update({ keyword: e.target.value })}
                    className={`${INPUT_CLS} pl-9 font-normal`}
                  />
                </div>
              </Field>
              <div className="lg:col-span-2">
                <DateFieldVi
                  id="hs-checkin"
                  label="Nhận phòng"
                  variant="filter"
                  min={todayIso}
                  value={checkIn}
                  onChange={onCheckIn}
                />
              </div>
              <div className="lg:col-span-2">
                <DateFieldVi
                  id="hs-checkout"
                  label="Trả phòng"
                  variant="filter"
                  min={addDays(checkIn || todayIso, 1)}
                  value={checkOut}
                  onChange={onCheckOut}
                />
              </div>
              <Field id="hs-guests" label="Số khách" icon={Users} className="lg:col-span-2">
                <select
                  id="hs-guests"
                  value={guests}
                  onChange={(e) => update({ guests: e.target.value })}
                  className={INPUT_CLS}
                >
                  <option value="">Mọi số khách</option>
                  {[2, 4, 6].map((n) => (
                    <option key={n} value={n}>
                      Từ {n} khách
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                id="hs-price"
                label="Giá mỗi đêm"
                icon={SlidersHorizontal}
                className="lg:col-span-2"
              >
                <select
                  id="hs-price"
                  value={priceRange}
                  onChange={(e) => update({ priceRange: e.target.value as PriceRangeKey }, true)}
                  className={INPUT_CLS}
                >
                  {PRICE_RANGES.map((o) => (
                    <option key={o.label} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="sm:col-span-2 lg:col-span-1">
                <button
                  type="submit"
                  className="w-full h-[38px] ag-btn-gold px-3 text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Filter className="w-4 h-4" />
                  Lọc
                </button>
              </div>
            </form>
          </section>

          <h2 className="sr-only">Danh sách Homestay phù hợp</h2>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-7 mb-5 text-sm text-[#4b5563]">
            <span>
              Tìm thấy <strong className="text-[#1c3d31]">{totalElements}</strong> Homestay phù hợp
              {priceRange && (
                <span className="ml-1.5 text-xs text-[#1c3d31] font-medium">
                  ({PRICE_RANGES.find((p) => p.key === priceRange)?.label})
                </span>
              )}
            </span>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1c3d31]">
              <span>Sắp xếp:</span>
              <select
                aria-label="Sắp xếp Homestay"
                value={sort}
                onChange={(e) => update({ sort: e.target.value as SortKey }, true)}
                className="px-3 py-1.5 rounded-xl bg-white border border-black/10 text-xs font-semibold text-[#1c3d31] focus:outline-none focus:border-[#1c3d31] cursor-pointer"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.label} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {loading ? (
            <div className="py-20 flex flex-col items-center gap-3 text-[#1c3d31]">
              <Loader2 className="w-8 h-8 animate-spin" />
              <span className="text-sm font-medium">Đang tải danh sách Homestay...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-black/5 shadow-sm">
              <p className="font-serif text-xl font-bold text-[#1c3d31]">
                Không tìm thấy Homestay nào phù hợp
              </p>
              <button
                type="button"
                onClick={reset}
                className="mt-5 ag-btn-forest px-5 py-2.5 text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Xóa lọc
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {items.map((h, idx) => (
                  <Reveal key={h.id} index={idx}>
                    <HomestayCard homestay={h} querySuffix={querySuffix} />
                  </Reveal>
                ))}
              </div>
              {totalElements > PAGE_SIZE && (
                <Pagination
                  className="mt-10"
                  page={page + 1}
                  limit={PAGE_SIZE}
                  total={totalElements}
                  onPageChange={(p) => setPage(p - 1)}
                  summaryLabel="homestay"
                />
              )}
            </>
          )}

          {/* Liên kết ngữ nghĩa sang 4 trang đích khu vực (SEO Hub & Internal Linking) */}
          <section
            aria-label="Cẩm nang homestay theo phân khu An Giang"
            className="mt-14 pt-10 border-t border-black/10 space-y-5"
          >
            <div className="space-y-1">
              <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                Khám Phá Homestay Theo 04 Phân Khu An Giang
              </h2>
              <p className="text-sm text-[#4b5563]">
                Xem kinh nghiệm du lịch, điểm tham quan, đặc sản và danh sách phòng chọn lọc tại
                từng khu vực.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {ALL_ZONE_SEO_PROFILES.map((z) => (
                <Link
                  key={z.slug}
                  href={`/khu-vuc/${z.slug}`}
                  className="group bg-white rounded-2xl p-4 border border-black/5 shadow-xs hover:border-[#1c3d31]/30 transition-all flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#7c5e08]">
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" /> {z.shortName}
                    </span>
                    <h3 className="font-serif text-base font-bold text-[#1c3d31] group-hover:text-[#7c5e08] transition-colors">
                      {z.name}
                    </h3>
                    <p className="text-xs text-[#4b5563] line-clamp-2">{z.typicalPrice}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1c3d31]">
                    Xem cẩm nang & phòng <ArrowRight className="w-3.5 h-3.5" />
                  </span>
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
