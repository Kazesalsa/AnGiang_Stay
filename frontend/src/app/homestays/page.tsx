"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { Calendar, Filter, Loader2, Search, SlidersHorizontal, Users } from "lucide-react";
import { HomestayCard } from "@/components/homestay/HomestayCard";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Reveal } from "@/components/ui/Reveal";
import { api } from "@/lib/api";
import { FALLBACK_HOMESTAYS } from "@/lib/fallback-data";
import { ZONE_META } from "@/lib/format";
import type { HomestaySummary, ZoneCode } from "@/types/api";

const ZONE_OPTIONS: { code: ZoneCode | ""; label: string }[] = [
  { code: "", label: "Tất cả An Giang" },
  { code: "CHAU_DOC", label: "Châu Đốc — Núi Sam" },
  { code: "TINH_BIEN", label: "Tịnh Biên — Trà Sư" },
  { code: "TRI_TON", label: "Tri Tôn — Hồ Tà Pạ" },
  { code: "LONG_XUYEN", label: "Long Xuyên — Cù Lao" },
];

function HomestaysContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [zoneCode, setZoneCode] = useState<ZoneCode | "">(
    (searchParams.get("zoneCode") as ZoneCode) || ""
  );
  const [keyword, setKeyword] = useState(searchParams.get("keyword") || "");
  const [checkIn, setCheckIn] = useState(searchParams.get("checkIn") || "");
  const [checkOut, setCheckOut] = useState(searchParams.get("checkOut") || "");
  const [guests, setGuests] = useState(searchParams.get("guests") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") || "");
  const [page, setPage] = useState(0);

  const [items, setItems] = useState<HomestaySummary[]>(FALLBACK_HOMESTAYS);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(FALLBACK_HOMESTAYS.length);
  const [loading, setLoading] = useState(true);
  const [offlineMode, setOfflineMode] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setOfflineMode(false);
    try {
      const res = await api.public.homestays({
        zoneCode: zoneCode || undefined,
        keyword: keyword.trim() || undefined,
        checkIn: checkIn || undefined,
        checkOut: checkOut || undefined,
        guests: guests ? Number(guests) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        page,
        size: 9,
      });
      setItems(res.content);
      setTotalPages(Math.max(1, res.totalPages));
      setTotalElements(res.totalElements);
    } catch {
      // Lọc cục bộ trên FALLBACK_HOMESTAYS nếu backend chưa chạy
      let filtered = [...FALLBACK_HOMESTAYS];
      if (zoneCode) filtered = filtered.filter((h) => h.zoneCode === zoneCode);
      if (keyword.trim()) {
        const kw = keyword.trim().toLowerCase();
        filtered = filtered.filter(
          (h) =>
            h.name.toLowerCase().includes(kw) || h.zoneName.toLowerCase().includes(kw)
        );
      }
      if (guests) {
        filtered = filtered.filter((h) => (h.maxGuests || 4) >= Number(guests));
      }
      if (maxPrice) {
        filtered = filtered.filter(
          (h) => (h.minBasePrice || 0) <= Number(maxPrice)
        );
      }
      setItems(filtered);
      setTotalPages(1);
      setTotalElements(filtered.length);
      setOfflineMode(true);
    } finally {
      setLoading(false);
    }
  }, [zoneCode, keyword, checkIn, checkOut, guests, maxPrice, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const applyFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    const params = new URLSearchParams();
    if (zoneCode) params.set("zoneCode", zoneCode);
    if (keyword.trim()) params.set("keyword", keyword.trim());
    if (checkIn) params.set("checkIn", checkIn);
    if (checkOut) params.set("checkOut", checkOut);
    if (guests) params.set("guests", guests);
    if (maxPrice) params.set("maxPrice", maxPrice);
    router.replace(`/homestays${params.toString() ? `?${params.toString()}` : ""}`);
  };

  const querySuffix =
    checkIn && checkOut ? `?checkIn=${checkIn}&checkOut=${checkOut}` : "";

  return (
    <>
      <SiteHeader />

      {/* Deep Forest Banner */}
      <section className="bg-[#1c3d31] pt-32 pb-14 px-4 text-center text-white">
        <span className="inline-block px-3.5 py-1 rounded-full bg-white/10 text-[#f0d870] text-xs font-bold tracking-[0.16em] uppercase mb-3">
          Lưu trú bản địa An Giang
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">
          {zoneCode ? ZONE_META[zoneCode].label : "Tất Cả Homestay Tại An Giang"}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-white/80 max-w-2xl mx-auto">
          Lọc phòng trống theo phân khu, ngày lưu trú, số lượng khách và ngân sách với giá niêm yết minh bạch từng đêm.
        </p>
      </section>

      {/* Crisp White Filter Strip */}
      <section className="bg-white border-b border-black/5 shadow-sm sticky top-20 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
          {/* Zone Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {ZONE_OPTIONS.map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  setZoneCode(opt.code);
                  setPage(0);
                }}
                className={clsx(
                  "px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all duration-300 cursor-pointer border",
                  zoneCode === opt.code
                    ? "bg-[#1c3d31] text-white border-[#1c3d31] shadow-sm"
                    : "bg-white text-[#2c2c2c] border-black/10 hover:border-[#1c3d31]"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Detailed Multi-criteria Search Form */}
          <form
            onSubmit={applyFilterSubmit}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center"
          >
            <div className="lg:col-span-3 relative">
              <Search className="w-4 h-4 text-[#6b7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm tên homestay, địa danh..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#f4efeb]/70 border border-black/10 text-sm focus:outline-none focus:border-[#1c3d31]"
              />
            </div>

            <div className="lg:col-span-2 relative">
              <Calendar className="w-3.5 h-3.5 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                aria-label="Ngày nhận phòng"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className="w-full pl-8 pr-2 py-2 rounded-xl bg-[#f4efeb]/70 border border-black/10 text-xs sm:text-sm focus:outline-none focus:border-[#1c3d31]"
              />
            </div>

            <div className="lg:col-span-2 relative">
              <Calendar className="w-3.5 h-3.5 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                aria-label="Ngày trả phòng"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full pl-8 pr-2 py-2 rounded-xl bg-[#f4efeb]/70 border border-black/10 text-xs sm:text-sm focus:outline-none focus:border-[#1c3d31]"
              />
            </div>

            <div className="lg:col-span-2 relative">
              <Users className="w-3.5 h-3.5 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={guests}
                onChange={(e) => setGuests(e.target.value)}
                className="w-full pl-8 pr-2 py-2 rounded-xl bg-[#f4efeb]/70 border border-black/10 text-sm focus:outline-none focus:border-[#1c3d31]"
              >
                <option value="">Mọi số khách</option>
                <option value="2">Từ 2 khách</option>
                <option value="4">Từ 4 khách</option>
                <option value="6">Từ 6 khách</option>
              </select>
            </div>

            <div className="lg:col-span-2 relative">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="w-full pl-8 pr-2 py-2 rounded-xl bg-[#f4efeb]/70 border border-black/10 text-sm focus:outline-none focus:border-[#1c3d31]"
              >
                <option value="">Mọi mức giá</option>
                <option value="550000">Dưới 550.000 ₫</option>
                <option value="750000">Dưới 750.000 ₫</option>
                <option value="1000000">Dưới 1.000.000 ₫</option>
              </select>
            </div>

            <button
              type="submit"
              className="lg:col-span-1 ag-btn-gold py-2 px-3 text-sm inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Filter className="w-4 h-4" />
              Lọc
            </button>
          </form>
        </div>
      </section>

      {/* Results Grid on Warm Sand */}
      <main className="flex-1 bg-[#f4efeb] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6 text-sm text-[#6b7280]">
            <span>
              Tìm thấy <strong className="text-[#1c3d31]">{totalElements}</strong> Homestay phù hợp
            </span>
            {offlineMode && (
              <span className="text-xs px-3 py-1 rounded-full bg-amber-100 text-amber-900">
                Chế độ xem trước (Backend localhost:8080 chưa chạy)
              </span>
            )}
          </div>

          {loading ? (
            <div className="py-20 flex flex-col items-center gap-3 text-[#1c3d31]">
              <Loader2 className="w-8 h-8 animate-spin" />
              <span className="text-sm font-medium">Đang tải danh sách Homestay...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-black/5">
              <p className="font-serif text-xl font-bold text-[#1c3d31]">
                Chưa có Homestay khớp bộ lọc hiện tại
              </p>
              <p className="text-sm text-[#6b7280] mt-2">
                Hãy thử đổi phân khu, nới rộng mức giá hoặc chọn ngày nhận phòng khác.
              </p>
              <button
                type="button"
                onClick={() => {
                  setZoneCode("");
                  setKeyword("");
                  setCheckIn("");
                  setCheckOut("");
                  setGuests("");
                  setMaxPrice("");
                  setPage(0);
                }}
                className="mt-5 ag-btn-forest px-5 py-2.5 text-sm cursor-pointer"
              >
                Xóa toàn bộ bộ lọc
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
