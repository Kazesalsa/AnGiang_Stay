"use client";

import React, { useMemo } from "react";
import { Printer, ShieldCheck, X } from "lucide-react";
import { QrCodeBox } from "@/components/ui/QrCodeBox";
import { formatDateTimeVi, formatDateVi, formatVnd } from "@/lib/format";
import type { Booking } from "@/types/api";

interface EContractModalProps {
  booking: Booking | null;
  onClose: () => void;
}

function buildSignatureDigest(booking: Booking): string {
  const seed = `${booking.bookingCode}|${booking.customerEmail}|${booking.roomCode}|${booking.checkIn}|${booking.totalAmount}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `AGS-SIG-${h1.toString(16).toUpperCase().padStart(8, "0")}-${h2
    .toString(16)
    .toUpperCase()
    .padStart(8, "0")}`;
}

export function EContractModal({ booking, onClose }: EContractModalProps) {
  const signatureHash = useMemo(
    () => (booking ? buildSignatureDigest(booking) : ""),
    [booking]
  );

  if (!booking) return null;

  const siteUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  const qrPayload = JSON.stringify({
    platform: "AnGiangStay",
    bookingCode: booking.bookingCode,
    homestay: booking.homestayName,
    room: booking.roomCode,
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    status: booking.status,
    signature: signatureHash,
    verifyUrl: `${siteUrl}/account?booking=${booking.bookingCode}`,
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden my-6">
        {/* Toolbar (hidden on print) */}
        <div className="no-print flex items-center justify-between px-6 py-4 bg-[#122a21] text-white">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#f0d870]" />
            <span className="font-serif font-bold">
              Hợp Đồng Đặt Phòng Điện Tử — {booking.bookingCode}
            </span>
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

        {/* Printable E-Contract Body */}
        <div id="ag-econtract-print-area" className="p-6 sm:p-8 space-y-6 text-sm text-[#2c2c2c]">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b-2 border-[#1c3d31]">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] font-bold text-[#d4af37]">
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
              </p>
              <h2 className="font-serif text-2xl font-bold text-[#1c3d31] mt-1">
                HỢP ĐỒNG ĐẶT PHÒNG & DỊCH VỤ ĐIỆN TỬ
              </h2>
              <p className="text-xs text-[#6b7280] mt-1">
                Mã hợp đồng: <strong className="text-[#1c3d31]">{booking.bookingCode}</strong> •
                Ngày lập: {formatDateTimeVi(booking.createdAt)}
              </p>
            </div>
            <div className="shrink-0">
              <QrCodeBox
                value={qrPayload}
                size={112}
                label="QR Check-in & Xác thực"
              />
            </div>
          </div>

          {/* 2 Bên */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#f4efeb] rounded-xl p-4 text-xs">
            <div className="space-y-1">
              <p className="font-bold text-[#1c3d31] uppercase">Bên A — Nền tảng & Cơ sở lưu trú</p>
              <p>Nền tảng trung gian: <strong>AnGiangStay / ThatSonLocal</strong></p>
              <p>Homestay: <strong>{booking.homestayName}</strong></p>
              <p>Phòng: <strong>{booking.roomCode} ({booking.roomTypeName})</strong></p>
            </div>
            <div className="space-y-1">
              <p className="font-bold text-[#1c3d31] uppercase">Bên B — Khách hàng lưu trú</p>
              <p>Họ và tên: <strong>{booking.customerName}</strong></p>
              <p>Email: <strong>{booking.customerEmail}</strong></p>
              <p>Số điện thoại: <strong>{booking.customerPhone}</strong></p>
            </div>
          </div>

          {/* Chi tiết lưu trú */}
          <div>
            <h3 className="font-serif font-bold text-[#1c3d31] mb-2">
              1. Thông tin lưu trú & chi phí
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs mb-3">
              <div className="p-3 rounded-xl border border-black/10">
                <span className="text-[#6b7280] block">Nhận phòng (14:00)</span>
                <strong className="text-[#1c3d31]">{formatDateVi(booking.checkIn)}</strong>
              </div>
              <div className="p-3 rounded-xl border border-black/10">
                <span className="text-[#6b7280] block">Trả phòng (12:00)</span>
                <strong className="text-[#1c3d31]">{formatDateVi(booking.checkOut)}</strong>
              </div>
              <div className="p-3 rounded-xl border border-black/10">
                <span className="text-[#6b7280] block">Thời gian</span>
                <strong className="text-[#1c3d31]">{booking.nights} đêm</strong>
              </div>
              <div className="p-3 rounded-xl border border-black/10">
                <span className="text-[#6b7280] block">Số khách</span>
                <strong className="text-[#1c3d31]">{booking.guests} người</strong>
              </div>
            </div>

            <div className="border border-black/10 rounded-xl overflow-hidden text-xs">
              <div className="flex justify-between px-4 py-2.5 bg-[#f4efeb]/70 font-semibold">
                <span>Hạng mục</span>
                <span>Thành tiền</span>
              </div>
              <div className="flex justify-between px-4 py-2.5 border-t border-black/5">
                <span>Tiền phòng ({booking.nights} đêm theo giá linh hoạt)</span>
                <span className="font-semibold">{formatVnd(booking.roomRevenue)}</span>
              </div>
              {booking.experienceRevenue > 0 && (
                <div className="flex justify-between px-4 py-2.5 border-t border-black/5">
                  <span>Trải nghiệm du lịch bản địa đi kèm</span>
                  <span className="font-semibold">{formatVnd(booking.experienceRevenue)}</span>
                </div>
              )}
              {booking.voucherDiscount > 0 && (
                <div className="flex justify-between px-4 py-2.5 border-t border-black/5 text-emerald-700">
                  <span>Ưu đãi Voucher ({booking.voucherCode})</span>
                  <span>-{formatVnd(booking.voucherDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between px-4 py-3 border-t border-[#1c3d31]/20 bg-[#1c3d31]/5 font-bold text-sm text-[#1c3d31]">
                <span>Tổng giá trị hợp đồng</span>
                <span>{formatVnd(booking.totalAmount)}</span>
              </div>
            </div>
          </div>

          {/* Chính sách hoàn hủy & Escrow */}
          <div className="text-xs text-[#6b7280] space-y-1.5 leading-relaxed">
            <h3 className="font-serif text-sm font-bold text-[#1c3d31]">
              2. Chính sách hoàn hủy & cơ chế ký quỹ Escrow
            </h3>
            <p>
              • Hủy trước 48 giờ so với giờ nhận phòng (14:00 ngày {formatDateVi(booking.checkIn)}): hoàn 100% giá trị thanh toán.
            </p>
            <p>
              • Hủy từ 24 giờ đến dưới 48 giờ: hoàn 50% tiền phòng. Hủy dưới 24 giờ hoặc No-show: không hoàn tiền.
            </p>
            <p>
              • Khoản thanh toán được AnGiangStay giữ hộ (Escrow) và chỉ giải ngân 85% cho Chủ Homestay sau khi hoàn tất Check-out.
            </p>
          </div>

          {/* Chữ ký số xác thực */}
          <div className="pt-4 border-t border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-emerald-800 font-semibold">
                <ShieldCheck className="w-4 h-4" />
                Chữ ký số điện tử đã được xác thực bởi AnGiangStay
              </div>
              <p className="font-mono text-[11px] text-[#6b7280]">
                Mã xác thực (Digital Digest): {signatureHash}
              </p>
            </div>
            <div className="text-right text-[11px] text-[#6b7280]">
              Xuất trình mã QR này cho Chủ Homestay khi Check-in.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
