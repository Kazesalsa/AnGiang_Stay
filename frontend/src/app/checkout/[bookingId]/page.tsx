"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { EContractModal } from "@/components/booking/EContractModal";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { QrCodeBox } from "@/components/ui/QrCodeBox";
import { BookingStatusBadge } from "@/components/ui/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { formatDateVi, formatVnd } from "@/lib/format";
import { trackEvent } from "@/lib/tracking";
import type { Booking, PaymentLink } from "@/types/api";

export default function CheckoutPage() {
  const params = useParams<{ bookingId: string }>();
  const bookingId = Number(params.bookingId);

  const [booking, setBooking] = useState<Booking | null>(null);
  const [payment, setPayment] = useState<PaymentLink | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [showContract, setShowContract] = useState(false);

  const loadCheckout = useCallback(async () => {
    if (!Number.isFinite(bookingId)) return;
    setLoading(true);
    setError(null);
    try {
      const b = await api.bookings.detail(bookingId);
      setBooking(b);
      if (b.status === "PENDING_HOLD") {
        const pay = await api.payments.createLink(bookingId);
        setPayment(pay);
      }
    } catch (err: unknown) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Không tải được thông tin thanh toán. Hãy đảm bảo bạn đã đăng nhập đúng tài khoản đặt phòng."
      );
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    loadCheckout();
  }, [loadCheckout]);

  // Đếm ngược thời gian giữ chỗ 15 phút
  useEffect(() => {
    const expiresAt = payment?.holdExpiresAt || booking?.holdExpiresAt;
    if (!expiresAt || booking?.status !== "PENDING_HOLD") {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [payment?.holdExpiresAt, booking?.holdExpiresAt, booking?.status]);

  const handleSyncPayment = async () => {
    setSyncing(true);
    setError(null);
    try {
      const synced = await api.payments.sync(bookingId);
      setPayment(synced);
      const updatedBooking = await api.bookings.detail(bookingId);
      setBooking(updatedBooking);
      if (updatedBooking.status === "CONFIRMED" || synced.status === "PAID") {
        trackEvent("purchase", {
          bookingId: updatedBooking.id,
          bookingCode: updatedBooking.bookingCode,
          totalAmount: updatedBooking.totalAmount,
        });
      }
    } catch (err: unknown) {
      setError(
        err instanceof ApiError ? err.message : "Chưa ghi nhận thanh toán thành công."
      );
    } finally {
      setSyncing(false);
    }
  };

  const mins = secondsLeft != null ? Math.floor(secondsLeft / 60) : 0;
  const secs = secondsLeft != null ? secondsLeft % 60 : 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#f4efeb]">
      <SiteHeader solid />

      <main className="flex-1 pt-28 pb-16 px-4">
        <div className="max-w-5xl mx-auto">
          {loading ? (
            <div className="bg-white rounded-3xl p-14 flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#1c3d31]" />
              <p className="text-sm text-[#6b7280]">Đang khởi tạo mã thanh toán PayOS VietQR...</p>
            </div>
          ) : error && !booking ? (
            <div className="bg-white rounded-3xl p-10 text-center space-y-4">
              <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
              <h1 className="font-serif text-2xl font-bold text-[#1c3d31]">
                Không thể mở trang thanh toán
              </h1>
              <p className="text-sm text-[#6b7280]">{error}</p>
              <Link href="/account" className="ag-btn-forest px-5 py-2.5 text-sm inline-block">
                Về danh sách đơn của tôi
              </Link>
            </div>
          ) : booking ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: VietQR Payment Box */}
              <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-black/5 shadow-sm space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-black/5">
                  <div>
                    <span className="text-xs uppercase tracking-wider font-bold text-[#d4af37]">
                      Thanh toán Escrow PayOS VietQR
                    </span>
                    <h1 className="font-serif text-2xl font-bold text-[#1c3d31] mt-0.5">
                      Đơn {booking.bookingCode}
                    </h1>
                  </div>
                  <BookingStatusBadge status={booking.status} />
                </div>

                {booking.status === "CONFIRMED" || booking.status === "COMPLETED" ? (
                  <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-4">
                    <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" />
                    <h2 className="font-serif text-2xl font-bold text-emerald-900">
                      Thanh Toán Thành Công!
                    </h2>
                    <p className="text-sm text-emerald-800">
                      Phòng <strong>{booking.roomCode}</strong> tại{" "}
                      <strong>{booking.homestayName}</strong> đã được xác nhận chính thức.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowContract(true)}
                        className="ag-btn-gold px-5 py-2.5 text-sm inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileText className="w-4 h-4" />
                        Xem & Tải Hợp Đồng PDF + QR
                      </button>
                      <Link
                        href="/account"
                        className="ag-btn-forest px-5 py-2.5 text-sm inline-flex items-center"
                      >
                        Quản lý đơn của tôi
                      </Link>
                    </div>
                  </div>
                ) : (
                  <>
                    {secondsLeft != null && (
                      <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Clock className="w-4 h-4" />
                          Thời gian giữ phòng còn lại
                        </span>
                        <span className="font-mono text-base font-bold">
                          {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row items-center gap-6 bg-[#f4efeb]/70 rounded-2xl p-5">
                      <QrCodeBox
                        value={
                          payment?.qrCode ||
                          payment?.checkoutUrl ||
                          `ANGIANGSTAY|${booking.bookingCode}|${booking.totalAmount}`
                        }
                        size={190}
                        label="Quét bằng App Ngân hàng"
                      />
                      <div className="flex-1 space-y-2 text-xs sm:text-sm">
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6b7280]">Số tiền:</span>
                          <strong className="text-[#1c3d31] text-base">
                            {formatVnd(payment?.amount || booking.totalAmount)}
                          </strong>
                        </div>
                        {payment?.accountNumber && (
                          <div className="flex justify-between gap-2">
                            <span className="text-[#6b7280]">Số tài khoản:</span>
                            <strong className="font-mono text-[#1c3d31]">
                              {payment.accountNumber}
                            </strong>
                          </div>
                        )}
                        {payment?.accountName && (
                          <div className="flex justify-between gap-2">
                            <span className="text-[#6b7280]">Chủ tài khoản:</span>
                            <strong className="text-[#1c3d31]">{payment.accountName}</strong>
                          </div>
                        )}
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6b7280]">Nội dung CK:</span>
                          <strong className="font-mono text-[#1c3d31]">
                            {booking.bookingCode}
                          </strong>
                        </div>
                        <div className="pt-2 flex flex-wrap gap-2">
                          {payment?.checkoutUrl && (
                            <a
                              href={payment.checkoutUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="ag-btn-gold px-4 py-2 text-xs inline-flex items-center gap-1.5"
                            >
                              Mở cổng PayOS <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={syncing}
                            onClick={handleSyncPayment}
                            className="ag-btn-forest px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
                            Tôi đã chuyển khoản (Đồng bộ)
                          </button>
                        </div>
                      </div>
                    </div>

                    {error && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                        {error}
                      </div>
                    )}
                  </>
                )}

                <div className="flex items-start gap-2 text-xs text-[#6b7280] pt-2">
                  <ShieldCheck className="w-4 h-4 text-[#1c3d31] shrink-0 mt-0.5" />
                  <span>
                    Tiền thanh toán được giữ an toàn theo cơ chế ký quỹ Escrow của AnGiangStay, đảm bảo quyền lợi hoàn tiền theo chính sách minh bạch.
                  </span>
                </div>
              </div>

              {/* Right: Booking Summary */}
              <aside className="lg:col-span-5 bg-white rounded-3xl p-6 border border-black/5 shadow-sm space-y-4 text-sm">
                <h2 className="font-serif text-xl font-bold text-[#1c3d31]">
                  Tóm Tắt Đơn Đặt Phòng
                </h2>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#6b7280]">Homestay</span>
                    <strong className="text-[#1c3d31] text-right">{booking.homestayName}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6b7280]">Phòng</span>
                    <strong className="text-[#1c3d31]">
                      {booking.roomCode} ({booking.roomTypeName})
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6b7280]">Lưu trú</span>
                    <strong className="text-[#1c3d31]">
                      {formatDateVi(booking.checkIn)} → {formatDateVi(booking.checkOut)} ({booking.nights} đêm)
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6b7280]">Khách</span>
                    <strong className="text-[#1c3d31]">{booking.guests} người</strong>
                  </div>
                </div>

                <div className="border-t border-black/5 pt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#6b7280]">Tiền phòng</span>
                    <span>{formatVnd(booking.roomRevenue)}</span>
                  </div>
                  {booking.experienceRevenue > 0 && (
                    <div className="flex justify-between">
                      <span className="text-[#6b7280]">Trải nghiệm kèm theo</span>
                      <span>{formatVnd(booking.experienceRevenue)}</span>
                    </div>
                  )}
                  {booking.voucherDiscount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Voucher ({booking.voucherCode})</span>
                      <span>-{formatVnd(booking.voucherDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-black/10 text-base font-bold text-[#1c3d31]">
                    <span>Tổng cộng</span>
                    <span>{formatVnd(booking.totalAmount)}</span>
                  </div>
                </div>
              </aside>
            </div>
          ) : null}
        </div>
      </main>

      <EContractModal
        booking={showContract ? booking : null}
        onClose={() => setShowContract(false)}
      />
      <SiteFooter />
    </div>
  );
}
