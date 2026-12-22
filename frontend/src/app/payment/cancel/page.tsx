"use client";

import React from "react";
import { AlertCircle } from "lucide-react";
import {
  PaymentCard,
  PaymentLinks,
  PaymentShell,
  useBookingParams,
} from "../_components/PaymentShell";

function PaymentCancelContent() {
  const { id, code } = useBookingParams();
  return (
    <PaymentCard>
      <AlertCircle className="w-12 h-12 text-amber-600 mx-auto" />
      <h1 className="font-serif text-2xl font-bold text-[#1c3d31]">Chưa hoàn tất thanh toán</h1>
      <p className="text-sm text-[#6b7280]">
        {code ? `Đơn ${code}` : "Phòng đặt của bạn"} vẫn đang được giữ chỗ trong thời gian hiệu lực.
      </p>
      <PaymentLinks bookingId={id} primary="Quay lại thanh toán" />
    </PaymentCard>
  );
}

export default function PaymentCancelPage() {
  return (
    <PaymentShell>
      <PaymentCancelContent />
    </PaymentShell>
  );
}
