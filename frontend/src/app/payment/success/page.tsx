"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { api } from "@/lib/api";

function PaymentSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const bookingId = searchParams.get("bookingId");
  const bookingCode = searchParams.get("bookingCode");
  const [syncing, setSyncing] = useState(Boolean(bookingId));

  useEffect(() => {
    const id = Number(bookingId);
    if (!Number.isFinite(id) || id <= 0) {
      setSyncing(false);
      return;
    }
    let active = true;
    api.payments
      .sync(id)
      .catch(() => undefined)
      .finally(() => {
        if (!active) return;
        setSyncing(false);
        router.replace(`/checkout/${id}?payos=return`);
      });
    return () => {
      active = false;
    };
  }, [bookingId, router]);

  return (
    <div className="w-full max-w-md bg-white rounded-2xl p-8 border border-black/10 text-center space-y-4">
      {syncing ? (
        <>
          <Loader2 className="w-10 h-10 animate-spin text-[#1c3d31] mx-auto" />
          <h1 className="font-serif text-2xl font-bold text-[#1c3d31]">
            Đang xác nhận thanh toán...
          </h1>
          {bookingCode && (
            <p className="text-sm text-[#6b7280]">Mã đơn: {bookingCode}</p>
          )}
        </>
      ) : (
        <>
          <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" />
          <h1 className="font-serif text-2xl font-bold text-[#1c3d31]">
            Đã ghi nhận thanh toán
          </h1>
          {bookingCode && (
            <p className="text-sm text-[#6b7280]">Mã đơn: {bookingCode}</p>
          )}
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            {bookingId && (
              <Link
                href={`/checkout/${bookingId}`}
                className="ag-btn-gold px-5 py-2.5 text-sm"
              >
                Xem chi tiết &amp; Hợp đồng
              </Link>
            )}
            <Link href="/account" className="ag-btn-forest px-5 py-2.5 text-sm">
              Đơn đặt phòng của tôi
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f4efeb]">
      <SiteHeader solid />
      <main className="flex-1 pt-28 pb-16 px-4 flex items-center justify-center">
        <Suspense
          fallback={
            <div className="w-full max-w-md bg-white rounded-2xl p-10 flex justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-[#1c3d31]" />
            </div>
          }
        >
          <PaymentSuccessContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
