"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

function PaymentCancelContent() {
  const searchParams = useSearchParams();
  const bookingId = searchParams.get("bookingId");
  const bookingCode = searchParams.get("bookingCode");

  return (
    <div className="w-full max-w-md bg-white rounded-2xl p-8 border border-black/10 text-center space-y-4">
      <AlertCircle className="w-12 h-12 text-amber-600 mx-auto" />
      <h1 className="font-serif text-2xl font-bold text-[#1c3d31]">
        Chưa hoàn tất thanh toán
      </h1>
      <p className="text-sm text-[#6b7280]">
        {bookingCode
          ? `Đơn ${bookingCode} vẫn đang được giữ chỗ trong thời gian hiệu lực.`
          : "Phòng đặt của bạn vẫn đang được giữ chỗ trong thời gian hiệu lực."}
      </p>
      <div className="pt-2 flex flex-wrap justify-center gap-3">
        {bookingId && (
          <Link
            href={`/checkout/${bookingId}`}
            className="ag-btn-gold px-5 py-2.5 text-sm"
          >
            Quay lại thanh toán
          </Link>
        )}
        <Link href="/account" className="ag-btn-forest px-5 py-2.5 text-sm">
          Đơn đặt phòng của tôi
        </Link>
      </div>
    </div>
  );
}

export default function PaymentCancelPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f4efeb]">
      <SiteHeader solid />
      <main className="flex-1 pt-28 pb-16 px-4 flex items-center justify-center">
        <Suspense fallback={<div className="w-full max-w-md h-48 bg-white rounded-2xl animate-pulse" />}>
          <PaymentCancelContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
