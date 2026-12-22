"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import {
  PaymentCard,
  PaymentLinks,
  PaymentShell,
  useBookingParams,
} from "../_components/PaymentShell";

function PaymentSuccessContent() {
  const router = useRouter();
  const { id, code } = useBookingParams();
  const [syncing, setSyncing] = useState(id !== null);

  useEffect(() => {
    if (id === null) return;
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
  }, [id, router]);

  return (
    <PaymentCard>
      {syncing ? (
        <Loader2 className="w-10 h-10 animate-spin text-[#1c3d31] mx-auto" />
      ) : (
        <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" />
      )}
      <h1 className="font-serif text-2xl font-bold text-[#1c3d31]">
        {syncing ? "Đang xác nhận thanh toán..." : "Đã ghi nhận thanh toán"}
      </h1>
      {code && <p className="text-sm text-[#6b7280]">Mã đơn: {code}</p>}
      {!syncing && <PaymentLinks bookingId={id} primary="Xem chi tiết & Hợp đồng" />}
    </PaymentCard>
  );
}

export default function PaymentSuccessPage() {
  return (
    <PaymentShell>
      <PaymentSuccessContent />
    </PaymentShell>
  );
}
