"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { BookingStatusBadge } from "@/components/ui/StatusBadge";
import { api } from "@/lib/api";
import { formatDateTimeVi, formatDateVi, formatVnd } from "@/lib/format";
import type { ContractVerifyResult } from "@/types/api";

export default function VerifyContractPage() {
  const token = useParams<{ token: string }>().token;
  const [result, setResult] = useState<ContractVerifyResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    api.public
      .verifyContract(token)
      .then((res) => active && setResult(res))
      .catch(() =>
        active &&
          setResult({
            valid: false,
            message: "Không thể kết nối máy chủ xác thực hợp đồng.",
          }),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="min-h-screen flex flex-col bg-[#f4efeb]">
      <SiteHeader solid />
      <main className="flex-1 pt-28 pb-16 px-4">
        <div className="max-w-2xl mx-auto">
          {loading ? (
            <div className="bg-white rounded-3xl p-12 flex flex-col items-center gap-3 shadow-sm">
              <Loader2 className="w-8 h-8 animate-spin text-[#1c3d31]" />
              <p className="text-sm text-[#6b7280]">Đang xác thực chữ ký số hợp đồng...</p>
            </div>
          ) : result?.valid ? (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-emerald-200 shadow-sm space-y-6">
              <div className="flex items-start gap-3.5 p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                <CheckCircle2 className="w-7 h-7 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <h1 className="font-serif text-xl sm:text-2xl font-bold text-emerald-950">
                    Hợp Đồng Hợp Lệ — Đã Xác Thực Toàn Vẹn
                  </h1>
                  <p className="text-xs text-emerald-800 mt-1">{result.message}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                {[
                  ["Mã hợp đồng", result.contractCode],
                  ["Mã đơn đặt phòng", result.bookingCode],
                  ["Homestay", result.homestayName],
                  ["Phòng", `${result.roomCode} (${result.roomTypeName})`],
                  ["Khách lưu trú", result.maskedCustomerName],
                  [
                    "Thời gian lưu trú",
                    `${formatDateVi(result.checkIn)} → ${formatDateVi(result.checkOut)}`,
                  ],
                  ["Tổng giá trị", formatVnd(result.totalAmount)],
                  ["Thời điểm ký số", formatDateTimeVi(result.signedAt)],
                ].map(([label, val]) => (
                  <div key={String(label)} className="p-3 rounded-xl bg-[#faf8f5] border border-black/5">
                    <span className="block text-xs text-[#6b7280]">{label}</span>
                    <strong className="text-[#1c3d31]">{val || "—"}</strong>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-black/5 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#6b7280]">
                  <ShieldCheck className="w-4 h-4 text-[#1c3d31]" />
                  Trạng thái đơn:
                  {result.bookingStatus && <BookingStatusBadge status={result.bookingStatus} />}
                </span>
                {result.digitalSignaturePrefix && (
                  <span className="font-mono text-[#6b7280]">
                    HMAC: {result.digitalSignaturePrefix}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <Link href="/" className="ag-btn-forest px-5 py-2.5 text-xs">
                  Về trang chủ ThatSon Trails
                </Link>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-8 border border-rose-200 shadow-sm text-center space-y-4">
              <AlertTriangle className="w-12 h-12 text-rose-600 mx-auto" />
              <h1 className="font-serif text-2xl font-bold text-[#1c3d31]">
                Hợp Đồng Không Hợp Lệ
              </h1>
              <p className="text-sm text-[#6b7280]">
                {result?.message || "Mã QR xác thực không tồn tại hoặc dữ liệu đã bị thay đổi."}
              </p>
              <Link href="/" className="ag-btn-forest px-6 py-2.5 text-xs inline-block">
                Về trang chủ
              </Link>
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
