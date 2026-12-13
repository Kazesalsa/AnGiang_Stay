"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, Check, Copy, Search, Sparkles, Tag } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Reveal } from "@/components/ui/Reveal";
import { api } from "@/lib/api";
import { FALLBACK_EXPERIENCES, FALLBACK_VOUCHERS } from "@/lib/fallback-data";
import { formatVnd, ZONE_META } from "@/lib/format";
import { getExperienceImage } from "@/lib/media";
import { trackEvent } from "@/lib/tracking";
import type { Experience, Voucher, ZoneCode } from "@/types/api";

const ZONES: { code: ZoneCode | ""; label: string }[] = [
  { code: "", label: "Tất cả phân khu" },
  { code: "CHAU_DOC", label: "Châu Đốc" },
  { code: "TINH_BIEN", label: "Tịnh Biên" },
  { code: "TRI_TON", label: "Tri Tôn" },
  { code: "LONG_XUYEN", label: "Long Xuyên" },
];

export default function ExperiencesPage() {
  const [zoneCode, setZoneCode] = useState<ZoneCode | "">("");
  const [keyword, setKeyword] = useState("");
  const [items, setItems] = useState<Experience[]>(FALLBACK_EXPERIENCES);
  const [vouchers, setVouchers] = useState<Voucher[]>(FALLBACK_VOUCHERS);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.public
      .experiences({
        zoneCode: zoneCode || undefined,
        keyword: keyword.trim() || undefined,
      })
      .then((res) => {
        if (active) setItems(res);
      })
      .catch(() => {
        if (!active) return;
        let filtered = [...FALLBACK_EXPERIENCES];
        if (zoneCode) filtered = filtered.filter((e) => e.zoneCode === zoneCode);
        if (keyword.trim()) {
          const kw = keyword.trim().toLowerCase();
          filtered = filtered.filter(
            (e) =>
              e.name.toLowerCase().includes(kw) ||
              e.partnerName.toLowerCase().includes(kw)
          );
        }
        setItems(filtered);
      });

    api.public
      .vouchers()
      .then((v) => {
        if (active && v.length > 0) setVouchers(v);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [zoneCode, keyword]);

  const handleCopy = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCode(code);
    trackEvent("voucher_copy", { voucherCode: code });
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <>
      <SiteHeader />

      <section className="bg-[#1c3d31] pt-32 pb-14 px-4 text-center text-white">
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/10 text-[#f0d870] text-xs font-bold tracking-[0.16em] uppercase mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          15 Trải nghiệm bản địa An Giang
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">
          Trải Nghiệm Du Lịch Cùng Người Bản Địa
        </h1>
        <p className="mt-3 text-sm sm:text-base text-white/80 max-w-2xl mx-auto">
          Chèo xuồng rừng tràm, săn mây Thiên Cấm Sơn, thưởng thức ẩm thực Khmer và chợ nổi Long Xuyên — đặt kèm trực tiếp trong đơn phòng.
        </p>
      </section>

      {/* Filter strip */}
      <section className="bg-white border-b border-black/5 sticky top-20 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {ZONES.map((z) => (
              <button
                key={z.label}
                type="button"
                onClick={() => setZoneCode(z.code)}
                className={clsx(
                  "px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold border transition-all cursor-pointer",
                  zoneCode === z.code
                    ? "bg-[#1c3d31] text-white border-[#1c3d31]"
                    : "bg-white text-[#2c2c2c] border-black/10 hover:border-[#1c3d31]"
                )}
              >
                {z.label}
              </button>
            ))}
          </div>
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#6b7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm trải nghiệm, đối tác..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-full bg-[#f4efeb]/70 border border-black/10 text-sm focus:outline-none focus:border-[#1c3d31]"
            />
          </div>
        </div>
      </section>

      <main className="flex-1 bg-[#f4efeb] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((exp, idx) => (
              <Reveal key={exp.id} index={idx}>
                <article className="ag-card overflow-hidden flex flex-col h-full group">
                  <div className="aspect-[16/10] overflow-hidden relative bg-[#1c3d31]/10">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getExperienceImage(exp.id)}
                      alt={exp.name}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#d4af37] text-[#122a21] text-xs font-bold">
                      {ZONE_META[exp.zoneCode]?.shortName || exp.zoneName}
                    </span>
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <span className="text-xs text-[#6b7280] mb-1">
                      Đối tác: <strong className="text-[#1c3d31]">{exp.partnerName}</strong>
                    </span>
                    <h2 className="font-serif text-lg font-bold text-[#1c3d31] mb-3">
                      {exp.name}
                    </h2>
                    <div className="mt-auto pt-3.5 border-t border-black/5 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] text-[#6b7280] block">Giá trọn gói</span>
                        <span className="text-base font-bold text-[#1c3d31]">
                          {formatVnd(exp.price)}
                          <span className="text-xs font-normal text-[#6b7280]"> / khách</span>
                        </span>
                      </div>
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

          {/* Voucher Strip */}
          {vouchers.length > 0 && (
            <section className="bg-white rounded-3xl p-6 sm:p-8 border border-[#1c3d31]/10">
              <div className="flex items-center gap-2 mb-5">
                <Tag className="w-5 h-5 text-[#d4af37]" />
                <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                  Voucher Ưu Đãi Combo Phòng & Trải Nghiệm
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {vouchers.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-2xl border border-dashed border-[#d4af37] bg-[#f4efeb]/60 p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-mono font-bold text-[#1c3d31]">{v.code}</div>
                      <div className="text-xs font-semibold text-[#d4af37]">
                        Giảm{" "}
                        {v.discountType === "PERCENT"
                          ? `${v.discountValue}%`
                          : formatVnd(v.discountValue)}
                      </div>
                      <div className="text-[11px] text-[#6b7280] mt-0.5">
                        Đơn tối thiểu {formatVnd(v.minOrder)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(v.code)}
                      className="px-3.5 py-2 rounded-full bg-[#1c3d31] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      {copiedCode === v.code ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#f0d870]" /> Đã chép
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Sao chép
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
