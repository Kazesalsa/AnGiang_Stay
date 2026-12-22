"use client";

import React, { useMemo } from "react";
import { Printer, ShieldCheck, X } from "lucide-react";
import { QrCodeBox } from "@/components/ui/QrCodeBox";
import { formatDateTimeVi, formatDateVi, formatVnd, SITE_URL } from "@/lib/format";
import type { Booking } from "@/types/api";

const hex = (n: number) => n.toString(16).toUpperCase().padStart(8, "0");

function buildSignatureDigest(b: Booking): string {
  const seed = `${b.bookingCode}|${b.customerEmail}|${b.roomCode}|${b.checkIn}|${b.totalAmount}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `AGS-SIG-${hex(h1)}-${hex(h2)}`;
}

const Info = ({ title, rows }: { title: string; rows: [string, React.ReactNode][] }) => (
  <div className="space-y-1">
    <p className="font-bold text-[#1c3d31] uppercase">{title}</p>
    {rows.map(([k, v]) => (
      <p key={k}>
        {k}: <strong>{v}</strong>
      </p>
    ))}
  </div>
);

export function EContractModal({
  booking,
  onClose,
}: {
  booking: Booking | null;
  onClose: () => void;
}) {
  const signature = useMemo(() => (booking ? buildSignatureDigest(booking) : ""), [booking]);
  if (!booking) return null;

  const origin = typeof window !== "undefined" ? window.location.origin : SITE_URL;
  const qrPayload = JSON.stringify({
    platform: "ThatSon Trails",
    bookingCode: booking.bookingCode,
    homestay: booking.homestayName,
    room: booking.roomCode,
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    status: booking.status,
    signature,
    verifyUrl: `${origin}/account?booking=${booking.bookingCode}`,
  });
  const facts: [string, string][] = [
    ["Nhận phòng", formatDateVi(booking.checkIn)],
    ["Trả phòng", formatDateVi(booking.checkOut)],
    ["Thời gian", `${booking.nights} đêm`],
    ["Số khách", `${booking.guests} người`],
  ];
  const lines: [string, string, string?][] = [
    [`Tiền phòng (${booking.nights} đêm)`, formatVnd(booking.roomRevenue)],
    ...(booking.experienceRevenue > 0
      ? [["Trải nghiệm bản địa đi kèm", formatVnd(booking.experienceRevenue)] as [string, string]]
      : []),
    ...(booking.voucherDiscount > 0
      ? [
          [
            `Giảm giá (${booking.voucherCode})`,
            `-${formatVnd(booking.voucherDiscount)}`,
            "text-emerald-700",
          ] as [string, string, string],
        ]
      : []),
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden my-6">
        <div className="no-print flex items-center justify-between px-6 py-4 bg-[#122a21] text-white">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#f0d870]" />
            <span className="font-serif font-bold">Xác Nhận Đặt Phòng — {booking.bookingCode}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="ag-btn-gold px-4 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              In / Lưu PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div id="ag-econtract-print-area" className="p-6 sm:p-8 space-y-6 text-sm text-[#2c2c2c]">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b-2 border-[#1c3d31]">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                PHIẾU XÁC NHẬN ĐẶT PHÒNG
              </h2>
              <p className="text-xs text-[#6b7280] mt-1">
                Mã đơn: <strong className="text-[#1c3d31]">{booking.bookingCode}</strong> •{" "}
                {formatDateTimeVi(booking.createdAt)}
              </p>
            </div>
            <div className="shrink-0">
              <QrCodeBox value={qrPayload} size={108} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#f4efeb] rounded-xl p-4 text-xs">
            <Info
              title="Cơ sở lưu trú"
              rows={[
                ["Nền tảng", "ThatSon Trails"],
                ["Homestay", booking.homestayName],
                ["Phòng", `${booking.roomCode} (${booking.roomTypeName})`],
              ]}
            />
            <Info
              title="Khách đặt phòng"
              rows={[
                ["Họ và tên", booking.customerName],
                ["Email", booking.customerEmail],
                ["Số điện thoại", booking.customerPhone],
              ]}
            />
          </div>

          <div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs mb-3">
              {facts.map(([k, v]) => (
                <div key={k} className="p-3 rounded-xl border border-black/10">
                  <span className="text-[#6b7280] block">{k}</span>
                  <strong className="text-[#1c3d31]">{v}</strong>
                </div>
              ))}
            </div>
            <div className="border border-black/10 rounded-xl overflow-hidden text-xs">
              {lines.map(([k, v, cls]) => (
                <div
                  key={k}
                  className={`flex justify-between px-4 py-2.5 border-b border-black/5 ${cls || ""}`}
                >
                  <span>{k}</span>
                  <span className={cls ? "" : "font-semibold"}>{v}</span>
                </div>
              ))}
              <div className="flex justify-between px-4 py-3 bg-[#1c3d31]/5 font-bold text-sm text-[#1c3d31]">
                <span>Tổng thanh toán</span>
                <span>{formatVnd(booking.totalAmount)}</span>
              </div>
            </div>
          </div>

          <div className="text-xs text-[#6b7280] space-y-1">
            <p>• Hủy trước 72 giờ nhận phòng: hoàn 80% tiền phòng và 100% trải nghiệm đi kèm.</p>
            <p>• Hủy từ 24 giờ đến dưới 72 giờ: hoàn 50% tiền phòng và 100% trải nghiệm đi kèm.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
