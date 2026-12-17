"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, Check, Copy, Loader2, Search, Tag } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Reveal } from "@/components/ui/Reveal";
import { api } from "@/lib/api";
import { copyTextToClipboard, formatVnd, ZONE_META } from "@/lib/format";
import { getExperienceImage, handleImageFallback } from "@/lib/media";
import { trackEvent } from "@/lib/tracking";
import type { Experience, Voucher, ZoneCode } from "@/types/api";

const ZONES: { code: ZoneCode | ""; label: string }[] = [
  { code: "", label: "Tất cả An Giang" },
  { code: "CHAU_DOC", label: "Châu Đốc" },
  { code: "TINH_BIEN", label: "Tịnh Biên" },
  { code: "TRI_TON", label: "Tri Tôn" },
  { code: "LONG_XUYEN", label: "Long Xuyên" },
];

export default function ExperiencesPage() {
  const [zoneCode, setZoneCode] = useState<ZoneCode | "">("");
  const [keyword, setKeyword] = useState("");
  const [items, setItems] = useState<Experience[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.public
      .experiences({
        zoneCode: zoneCode || undefined,
        keyword: keyword.trim() || undefined,
      })
      .then((res) => {
        if (active) setItems(res);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    api.public
      .vouchers()
      .then((v) => {
        if (active) setVouchers(v);
      })
      .catch(() => {
        if (active) setVouchers([]);
      });

    return () => {
      active = false;
    };
  }, [zoneCode, keyword]);

  const handleCopy = async (code: string) => {
    await copyTextToClipboard(code);
    try {
      window.sessionStorage.setItem("ag_saved_voucher", code);
    } catch {
      // ignore
    }
    setCopiedCode(code);
    trackEvent("voucher_copy", { voucherCode: code });
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <>
      <SiteHeader />

      <section className="bg-[#1c3d31] pt-32 pb-12 px-4 text-center text-white">
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">
          Trải Nghiệm Du Lịch Cùng Người Bản Địa
        </h1>
        <p className="mt-3 text-sm sm:text-base text-white/80 max-w-2xl mx-auto">
          Chèo xuồng rừng tràm, săn mây Thiên Cấm Sơn, thưởng thức ẩm thực Khmer và chợ nổi Long Xuyên.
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
              placeholder="Tìm trải nghiệm..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-full bg-[#f4efeb]/70 border border-black/10 text-sm focus:outline-none focus:border-[#1c3d31]"
            />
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
          ) : items.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-black/5 shadow-sm">
              <p className="font-serif text-xl font-bold text-[#1c3d31]">
                Không tìm thấy trải nghiệm phù hợp
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((exp, idx) => (
                <Reveal key={exp.id} index={idx}>
                  <article className="ag-card overflow-hidden flex flex-col h-full group">
                    <div className="aspect-[16/10] overflow-hidden relative bg-[#1c3d31]/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getExperienceImage(exp.id, exp.name)}
                        alt={exp.name}
                        loading="lazy"
                        onError={handleImageFallback}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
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

          {/* Voucher Strip */}
          {vouchers.length > 0 && (
            <section className="bg-white rounded-3xl p-6 sm:p-8 border border-[#1c3d31]/10">
              <div className="flex items-center gap-2 mb-5">
                <Tag className="w-5 h-5 text-[#d4af37]" />
                <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                  Voucher Ưu Đãi Đang Mở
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
                      <div className="text-xs text-[#6b7280] mt-0.5">
                        Đơn từ {formatVnd(v.minOrder)}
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
