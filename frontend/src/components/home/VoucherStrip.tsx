"use client";

import React, { useEffect, useState } from "react";
import { Tag } from "lucide-react";
import { CopyButton } from "@/components/ui/CopyButton";
import { formatVnd } from "@/lib/format";
import { trackEvent } from "@/lib/tracking";
import type { Voucher } from "@/types/api";

/** Dải mã ưu đãi dùng chung (Trang chủ & Trải nghiệm): sao chép mã + lưu sessionStorage + toast. */
export function VoucherStrip({
  vouchers,
  title,
  Heading = "h2",
}: {
  vouchers: Voucher[];
  title: string;
  Heading?: "h2" | "h3";
}) {
  const [toast, setToast] = useState("");
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const onCopied = (code: string) => {
    try {
      window.sessionStorage.setItem("ag_saved_voucher", code);
    } catch {
      /* chế độ riêng tư */
    }
    trackEvent("voucher_copy", { voucherCode: code });
    setToast(`Đã sao chép mã ${code}, dán tại bước thanh toán`);
  };

  if (!vouchers.length) return null;
  return (
    <section className="bg-white rounded-3xl p-6 sm:p-8 border border-[#1c3d31]/10 shadow-sm">
      <div className="flex items-center gap-2 mb-5">
        <Tag className="w-5 h-5 text-[#7c5e08]" aria-hidden="true" />
        <Heading className="font-serif text-2xl font-bold text-[#1c3d31]">{title}</Heading>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {vouchers.map((v) => (
          <div
            key={v.id}
            className="rounded-2xl border border-dashed border-[#d4af37] bg-[#f4efeb]/60 p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <div className="font-mono font-bold text-base text-[#1c3d31]">{v.code}</div>
              <div className="text-xs font-semibold text-[#7c5e08] mt-0.5">
                Giảm{" "}
                {v.discountType === "PERCENT" ? `${v.discountValue}%` : formatVnd(v.discountValue)}
              </div>
              <div className="text-xs text-[#4b5563] mt-0.5">Đơn từ {formatVnd(v.minOrder)}</div>
            </div>
            <CopyButton
              text={v.code}
              label="Sao chép mã"
              doneLabel="Đã chép"
              onCopied={() => onCopied(v.code)}
              className="px-3.5 py-2 rounded-full bg-[#1c3d31] text-white text-xs font-semibold hover:bg-[#122a21] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            />
          </div>
        ))}
      </div>
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[80] max-w-[90vw] rounded-full bg-[#122a21] px-5 py-2.5 text-sm font-medium text-white shadow-2xl"
        >
          {toast}
        </div>
      )}
    </section>
  );
}
