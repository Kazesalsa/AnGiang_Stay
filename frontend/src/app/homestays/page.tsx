"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import {
  Filter,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { HomestayCard } from "@/components/homestay/HomestayCard";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { DateFieldVi } from "@/components/ui/DateFieldVi";
import { Reveal } from "@/components/ui/Reveal";
import { api } from "@/lib/api";
import { addDays, toIsoDate, ZONE_META } from "@/lib/format";
import {
  ALL_AN_GIANG_BANNER,
  handleImageFallback,
  ZONE_IMAGES,
} from "@/lib/media";
import type { HomestaySummary, ZoneCode } from "@/types/api";

const ZONE_OPTIONS: { code: ZoneCode | ""; label: string }[] = [
  { code: "", label: "Tất cả An Giang" },
  { code: "CHAU_DOC", label: "Châu Đốc — Núi Sam" },
  { code: "TINH_BIEN", label: "Tịnh Biên — Trà Sư" },
  { code: "TRI_TON", label: "Tri Tôn — Hồ Tà Pạ" },
  { code: "LONG_XUYEN", label: "Long Xuyên — Cù Lao" },
];

type PriceRangeKey = "" | "UNDER_500K" | "500K_TO_750K" | "750K_TO_1M" | "FROM_1M";

const PRICE_RANGE_OPTIONS: {
  key: PriceRangeKey;
  label: string;
  minPrice?: number;
  maxPrice?: number;
}[] = [
  { key: "", label: "Mọi mức giá / đêm" },
  { key: "UNDER_500K", label: "Dưới 500k / đêm", maxPrice: 499999 },
  {
    key: "500K_TO_750K",
    label: "500k – dưới 750k / đêm",
    minPrice: 500000,
    maxPrice: 749999,
  },
  {
    key: "750K_TO_1M",
    label: "750k – dưới 1 triệu / đêm",
    minPrice: 750000,
    maxPrice: 999999,
  },
  { key: "FROM_1M", label: "Từ 1 triệu / đêm", minPrice: 1000000 },
];

function resolvePriceBounds(key: PriceRangeKey): {
  minPrice?: number;
  maxPrice?: number;
} {
  const found = PRICE_RANGE_OPTIONS.find((o) => o.key === key);
  return { minPrice: found?.minPrice, maxPrice: found?.maxPrice };
}

function HomestaysContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const todayIso = useMemo(() => toIsoDate(new Date()), []);

  const initialIn = searchParams.get("checkIn") || "";
  const safeInitialIn = initialIn && initialIn >= todayIso ? initialIn : "";
  const rawInitialOut = searchParams.get("checkOut") || "";
  const safeInitialOut =
    safeInitialIn && rawInitialOut > safeInitialIn
      ? rawInitialOut
      : safeInitialIn
      ? addDays(safeInitialIn, 1)
      : "";

  const [zoneCode, setZoneCode] = useState<ZoneCode | "">(
    (searchParams.get("zoneCode") as ZoneCode) || ""
  );
  const [keyword, setKeyword] = useState(searchParams.get("keyword") || "");
  const [checkIn, setCheckIn] = useState(safeInitialIn);
  const [checkOut, setCheckOut] = useState(safeInitialOut);
  const [guests, setGuests] = useState(searchParams.get("guests") || "");
  const [priceRange, setPriceRange] = useState<PriceRangeKey>(
    (searchParams.get("priceRange") as PriceRangeKey) || ""
  );
  const [page, setPage] = useState(0);

  const [items, setItems] = useState<HomestaySummary[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);

  const syncUrl = useCallback(
    (next: {
      zoneCode: ZoneCode | "";
      keyword: string;
      checkIn: string;
      checkOut: string;
      guests: string;
      priceRange: PriceRangeKey;
    }) => {
      const params = new URLSearchParams();
      if (next.zoneCode) params.set("zoneCode", next.zoneCode);
      if (next.keyword.trim()) params.set("keyword", next.keyword.trim());
      if (next.checkIn) params.set("checkIn", next.checkIn);
      if (next.checkOut) params.set("checkOut", next.checkOut);
      if (next.guests) params.set("guests", next.guests);
      if (next.priceRange) params.set("priceRange", next.priceRange);
      const qs = params.toString();
      router.replace(qs ? `/homestays?${qs}` : "/homestays", { scroll: false });
    },
    [router]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    const { minPrice, maxPrice } = resolvePriceBounds(priceRange);
    const validDates = Boolean(checkIn && checkOut && checkOut > checkIn);

    try {
      const res = await api.public.homestays({
        zoneCode: zoneCode || undefined,
        keyword: keyword.trim() || undefined,
        checkIn: validDates ? checkIn : undefined,
        checkOut: validDates ? checkOut : undefined,
        guests: guests ? Number(guests) : undefined,
        minPrice,
        maxPrice,
        page,
        size: 9,
      });
      setItems(res.content);
      setTotalPages(Math.max(1, res.totalPages));
      setTotalElements(res.totalElements);
    } catch {
      setItems([]);
      setTotalPages(1);
      setTotalElements(0);
    } finally {
      setLoading(false);
    }
  }, [zoneCode, keyword, checkIn, checkOut, guests, priceRange, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCheckInChange = (nextIn: string) => {
    setPage(0);
    if (!nextIn) {
      setCheckIn("");
      setCheckOut("");
      return;
    }
    const safeIn = nextIn < todayIso ? todayIso : nextIn;
    setCheckIn(safeIn);
    if (!checkOut || checkOut <= safeIn) {
      setCheckOut(addDays(safeIn, 1));
    }
  };

  const handleCheckOutChange = (nextOut: string) => {
    setPage(0);
    if (!nextOut) {
      if (!checkIn) setCheckOut("");
      return;
    }
    const baseIn = checkIn || todayIso;
    if (!checkIn) setCheckIn(baseIn);
    const minOut = addDays(baseIn, 1);
    setCheckOut(nextOut < minOut ? minOut : nextOut);
  };

  const applyFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    syncUrl({ zoneCode, keyword, checkIn, checkOut, guests, priceRange });
  };

  const hasActiveFilter = Boolean(
    zoneCode || keyword.trim() || checkIn || checkOut || guests || priceRange
  );

  const handleResetFilters = () => {
    setZoneCode("");
    setKeyword("");
    setCheckIn("");
    setCheckOut("");
    setGuests("");
    setPriceRange("");
    setPage(0);
    router.replace("/homestays", { scroll: false });
  };

  const bannerSrc = zoneCode ? ZONE_IMAGES[zoneCode] : ALL_AN_GIANG_BANNER;
  const querySuffix =
    checkIn && checkOut && checkOut > checkIn
      ? `?checkIn=${checkIn}&checkOut=${checkOut}`
      : "";

  return (
    <>
      <SiteHeader />

      {/* Zone-Reactive Photo Banner (~320px height) with Deep Forest Overlay (#19) */}
      <section className="relative h-[300px] sm:h-[320px] flex items-center justify-center overflow-hidden bg-[#122a21] pt-16 pb-10 px-4 text-center text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={bannerSrc}
          src={bannerSrc}
          alt={zoneCode ? ZONE_META[zoneCode].label : "Toàn cảnh du lịch An Giang"}
          onError={handleImageFallback}
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#122a21]/80 via-[#1c3d31]/72 to-[#122a21]/88" />

        <div className="relative z-10 max-w-3xl mx-auto">
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-white drop-shadow-sm">
            {zoneCode ? ZONE_META[zoneCode].label : "Homestay Tại An Giang"}
          </h1>
          {zoneCode && (
            <p className="mt-2 text-sm text-white/85 max-w-2xl mx-auto">
              {ZONE_META[zoneCode].tagline}
            </p>
          )}
        </div>
      </section>

      {/* Main Content + Overlapping Filter Card (-mt-10) so cards show above the fold (#18, #19, #21) */}
      <main className="flex-1 bg-[#f4efeb] pb-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <section
            aria-label="Bộ lọc tìm kiếm Homestay"
            className="relative z-30 -mt-10 bg-white rounded-2xl border border-[#1c3d31]/10 shadow-[0_14px_36px_rgba(18,42,33,0.12)] p-4 sm:p-5 space-y-3.5"
          >
            {/* Zone Filter Pills + Reset Action */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/5">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {ZONE_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setZoneCode(opt.code);
                      setPage(0);
                      syncUrl({
                        zoneCode: opt.code,
                        keyword,
                        checkIn,
                        checkOut,
                        guests,
                        priceRange,
                      });
                    }}
                    className={clsx(
                      "px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer border",
                      zoneCode === opt.code
                        ? "bg-[#1c3d31] text-white border-[#1c3d31] shadow-sm"
                        : "bg-[#f4efeb]/50 text-[#2c2c2c] border-black/10 hover:border-[#1c3d31]"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleResetFilters}
                disabled={!hasActiveFilter}
                className={clsx(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors",
                  hasActiveFilter
                    ? "text-rose-700 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                    : "text-[#6b7280]/50 bg-black/[0.03] cursor-not-allowed"
                )}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Xóa lọc
              </button>
            </div>

            {/* Labeled Multi-criteria Filter Form */}
            <form
              onSubmit={applyFilterSubmit}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-2 lg:col-span-3">
                <label
                  htmlFor="hs-keyword"
                  className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#1c3d31] mb-1"
                >
                  <Search className="w-3.5 h-3.5 text-[#1c3d31]" />
                  Tên homestay / địa danh
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="hs-keyword"
                    type="text"
                    placeholder="VD: Trà Sư, Núi Sam, Tà Pạ..."
                    value={keyword}
                    onChange={(e) => {
                      setKeyword(e.target.value);
                      setPage(0);
                    }}
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#f4efeb]/70 border border-black/10 text-sm text-[#1c3d31] focus:outline-none focus:border-[#1c3d31]"
                  />
                </div>
              </div>

              <div className="lg:col-span-2">
                <DateFieldVi
                  id="hs-checkin"
                  label="Nhận phòng"
                  variant="filter"
                  min={todayIso}
                  value={checkIn}
                  onChange={handleCheckInChange}
                />
              </div>

              <div className="lg:col-span-2">
                <DateFieldVi
                  id="hs-checkout"
                  label="Trả phòng"
                  variant="filter"
                  min={addDays(checkIn || todayIso, 1)}
                  value={checkOut}
                  onChange={handleCheckOutChange}
                />
              </div>

              <div className="lg:col-span-2">
                <label
                  htmlFor="hs-guests"
                  className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#1c3d31] mb-1"
                >
                  <Users className="w-3.5 h-3.5 text-[#1c3d31]" />
                  Số khách
                </label>
                <select
                  id="hs-guests"
                  value={guests}
                  onChange={(e) => {
                    setGuests(e.target.value);
                    setPage(0);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#f4efeb]/70 border border-black/10 text-sm font-medium text-[#1c3d31] focus:outline-none focus:border-[#1c3d31]"
                >
                  <option value="">Mọi số khách</option>
                  <option value="2">Từ 2 khách</option>
                  <option value="4">Từ 4 khách</option>
                  <option value="6">Từ 6 khách</option>
                </select>
              </div>

              <div className="lg:col-span-2">
                <label
                  htmlFor="hs-price"
                  className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#1c3d31] mb-1"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#1c3d31]" />
                  Giá mỗi đêm
                </label>
                <select
                  id="hs-price"
                  value={priceRange}
                  onChange={(e) => {
                    const nextRange = e.target.value as PriceRangeKey;
                    setPriceRange(nextRange);
                    setPage(0);
                    syncUrl({
                      zoneCode,
                      keyword,
                      checkIn,
                      checkOut,
                      guests,
                      priceRange: nextRange,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#f4efeb]/70 border border-black/10 text-sm font-medium text-[#1c3d31] focus:outline-none focus:border-[#1c3d31]"
                >
                  {PRICE_RANGE_OPTIONS.map((opt) => (
                    <option key={opt.label} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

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

          {/* Results Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 mt-7 mb-5 text-sm text-[#6b7280]">
            <span>
              Tìm thấy <strong className="text-[#1c3d31]">{totalElements}</strong> Homestay phù hợp
              {priceRange && (
                <span className="ml-1.5 text-xs text-[#1c3d31] font-medium">
                  ({PRICE_RANGE_OPTIONS.find((p) => p.key === priceRange)?.label})
                </span>
              )}
            </span>
          </div>

          {loading ? (
            <div className="py-20 flex flex-col items-center gap-3 text-[#1c3d31]">
              <Loader2 className="w-8 h-8 animate-spin" />
              <span className="text-sm font-medium">Đang tải danh sách Homestay...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-black/5 shadow-sm">
              <p className="font-serif text-xl font-bold text-[#1c3d31]">
                Không tìm thấy Homestay nào phù hợp khoảng lọc đã chọn
              </p>
              <p className="text-sm text-[#6b7280] mt-2">
                Hãy thử đổi khoảng giá mỗi đêm, phân khu hoặc chọn ngày nhận – trả phòng khác.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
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

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  {Array.from({ length: totalPages }, (_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPage(i)}
                      className={clsx(
                        "w-10 h-10 rounded-full text-sm font-semibold transition-all cursor-pointer",
                        i === page
                          ? "bg-[#1c3d31] text-[#f0d870]"
                          : "bg-white text-[#2c2c2c] hover:bg-[#1c3d31]/10"
                      )}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

export default function HomestaysPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f4efeb]" />}>
      <HomestaysContent />
    </Suspense>
  );
}
