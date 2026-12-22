"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

/** Query ?bookingId=&bookingCode= đã được kiểm tra: id là số nguyên dương, mã đơn chỉ gồm ký tự an toàn. */
export function useBookingParams() {
  const sp = useSearchParams();
  const id = Number(sp.get("bookingId"));
  const code = sp.get("bookingCode");
  return {
    id: Number.isInteger(id) && id > 0 ? id : null,
    code: code && /^[\w-]{1,40}$/.test(code) ? code : null,
  };
}

export const PaymentCard = ({ children }: { children: React.ReactNode }) => (
  <div className="w-full max-w-md bg-white rounded-2xl p-8 border border-black/10 text-center space-y-4">
    {children}
  </div>
);

export const PaymentLinks = ({
  bookingId,
  primary,
}: {
  bookingId: number | null;
  primary: string;
}) => (
  <div className="pt-2 flex flex-wrap justify-center gap-3">
    {bookingId && (
      <Link href={`/checkout/${bookingId}`} className="ag-btn-gold px-5 py-2.5 text-sm">
        {primary}
      </Link>
    )}
    <Link href="/account" className="ag-btn-forest px-5 py-2.5 text-sm">
      Đơn đặt phòng của tôi
    </Link>
  </div>
);

export function PaymentShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#f4efeb]">
      <SiteHeader solid />
      <main className="flex-1 pt-28 pb-16 px-4 flex items-center justify-center">
        <Suspense
          fallback={<div className="w-full max-w-md h-48 bg-white rounded-2xl animate-pulse" />}
        >
          {children}
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
