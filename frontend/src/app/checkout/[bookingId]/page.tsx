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
} from "lucide-react";
import { EContractModal } from "@/components/booking/EContractModal";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { QrCodeBox } from "@/components/ui/QrCodeBox";
import { BookingStatusBadge } from "@/components/ui/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatDateVi, formatVnd, safeHttpsUrl } from "@/lib/format";
import { trackEvent } from "@/lib/tracking";
import type { Booking, PaymentLink } from "@/types/api";

const Row = ({
  label,
  children,
  className = "",
  valueClass = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  valueClass?: string;
}) => (
  <div className={`flex justify-between gap-2 ${className}`}>
    <span className="text-[#6b7280]">{label}</span>
    <strong className={`text-[#1c3d31] ${valueClass}`}>{children}</strong>
  </div>
);
const pad = (n: number) => String(n).padStart(2, "0");

export default function CheckoutPage() {
  const bookingId = Number(useParams<{ bookingId: string }>().bookingId);
  const { user, loading: authLoading } = useAuth();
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
      let b = await api.bookings.detail(bookingId);
      const qs = new URLSearchParams(window.location.search);
      if (
        b.status === "PENDING_HOLD" &&
        (qs.get("payos") === "return" || qs.get("status") === "PAID")
      ) {
        try {
          setPayment(await api.payments.sync(bookingId));
          b = await api.bookings.detail(bookingId);
        } catch {
          /* hiện lại QR */
        }
      }
      setBooking(b);
      if (b.status === "PENDING_HOLD") setPayment(await api.payments.createLink(bookingId));
    } catch (err: unknown) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Không tải được thông tin thanh toán. Hãy đảm bảo bạn đã đăng nhập đúng tài khoản đặt phòng.",
      );
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    loadCheckout();
  }, [loadCheckout]);

  const expiresAt = payment?.holdExpiresAt || booking?.holdExpiresAt;
  const holding = booking?.status === "PENDING_HOLD";
  useEffect(() => {
    if (!expiresAt || !holding) return setSecondsLeft(null);
    const update = () =>
      setSecondsLeft(Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [expiresAt, holding]);

  const handleSyncPayment = async () => {
    setSyncing(true);
    setError(null);
    try {
      const synced = await api.payments.sync(bookingId);
      setPayment(synced);
      const updated = await api.bookings.detail(bookingId);
      setBooking(updated);
      if (updated.status === "CONFIRMED" || synced.status === "PAID") {
        trackEvent("purchase", {
          bookingId: updated.id,
          bookingCode: updated.bookingCode,
          totalAmount: updated.totalAmount,
        });
      }
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Chưa ghi nhận thanh toán thành công.");
    } finally {
      setSyncing(false);
    }
  };

  const qrPayload = payment?.qrCode || payment?.checkoutUrl || null;
  const checkoutUrl = safeHttpsUrl(payment?.checkoutUrl);
  const paid = booking?.status === "CONFIRMED" || booking?.status === "COMPLETED";
  const expiredOrCancelled =
    booking?.status === "EXPIRED" ||
    booking?.status === "CANCELLED" ||
    (booking?.status === "PENDING_HOLD" && secondsLeft === 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#f4efeb]">
      <SiteHeader solid />
      <main className="flex-1 pt-28 pb-16 px-4">
        <div className="max-w-5xl mx-auto">
          {loading ? (
            <div className="bg-white rounded-3xl p-14 flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#1c3d31]" />
              <p className="text-sm text-[#6b7280]">Đang khởi tạo mã thanh toán VietQR...</p>
            </div>
          ) : error && !booking ? (
            <div className="bg-white rounded-3xl p-10 text-center space-y-4">
              <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
              <h1 className="font-serif text-2xl font-bold text-[#1c3d31]">
                Không thể mở trang thanh toán
              </h1>
              <p className="text-sm text-[#6b7280]">{error}</p>
              <div className="flex flex-wrap justify-center gap-3">
                {!authLoading && !user && (
                  <Link
                    href={`/login?redirect=${encodeURIComponent(`/checkout/${bookingId}`)}`}
                    className="ag-btn-gold px-5 py-2.5 text-sm inline-block"
                  >
                    Đăng nhập
                  </Link>
                )}
                <Link href="/account" className="ag-btn-forest px-5 py-2.5 text-sm inline-block">
                  Về danh sách đơn của tôi
                </Link>
              </div>
            </div>
          ) : booking ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-black/5 shadow-sm space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-black/5">
                  <h1 className="font-serif text-2xl font-bold text-[#1c3d31]">
                    Thanh toán đơn {booking.bookingCode}
                  </h1>
                  <BookingStatusBadge status={booking.status} />
                </div>

                {paid ? (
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
                ) : expiredOrCancelled ? (
                  <div className="p-6 rounded-2xl bg-stone-100 border border-stone-300 text-center space-y-4">
                    <AlertCircle className="w-12 h-12 text-rose-600 mx-auto" />
                    <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                      {booking.status === "CANCELLED"
                        ? "Đơn đặt phòng đã bị hủy"
                        : "Đơn giữ phòng đã hết hạn"}
                    </h2>
                    <p className="text-sm text-[#6b7280]">
                      {booking.status === "CANCELLED"
                        ? "Đơn đặt phòng này đã được hủy và không thể tiếp tục thanh toán."
                        : "Thời gian giữ phòng 15 phút đã kết thúc và lịch phòng đã được mở lại."}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <Link
                        href={`/homestays/${booking.homestaySlug}`}
                        className="ag-btn-gold px-5 py-2.5 text-sm inline-flex items-center"
                      >
                        Đặt lại Homestay này
                      </Link>
                      <Link
                        href="/account"
                        className="ag-btn-forest px-5 py-2.5 text-sm inline-flex items-center"
                      >
                        Về đơn của tôi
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
                          {pad(Math.floor(secondsLeft / 60))}:{pad(secondsLeft % 60)}
                        </span>
                      </div>
                    )}
                    <div className="flex flex-col sm:flex-row items-center gap-6 bg-[#f4efeb]/70 rounded-2xl p-5">
                      {qrPayload && (
                        <QrCodeBox value={qrPayload} size={190} label="Quét bằng App Ngân hàng" />
                      )}
                      <div className="flex-1 w-full space-y-2 text-xs sm:text-sm">
                        <Row label="Số tiền:" valueClass="text-base">
                          {formatVnd(payment?.amount || booking.totalAmount)}
                        </Row>
                        {payment?.accountNumber && (
                          <Row label="Số tài khoản:" valueClass="font-mono">
                            {payment.accountNumber}
                          </Row>
                        )}
                        {payment?.accountName && (
                          <Row label="Chủ tài khoản:">{payment.accountName}</Row>
                        )}
                        <Row label="Nội dung CK:" valueClass="font-mono">
                          {booking.bookingCode}
                        </Row>
                        <div className="pt-2 flex flex-wrap gap-2">
                          {checkoutUrl && (
                            <a
                              href={checkoutUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ag-btn-gold px-4 py-2 text-xs inline-flex items-center gap-1.5"
                            >
                              Mở cổng thanh toán <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={syncing}
                            onClick={handleSyncPayment}
                            className="ag-btn-forest px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
                            Tôi đã chuyển khoản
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
              </div>

              <aside className="lg:col-span-5 bg-white rounded-3xl p-6 border border-black/5 shadow-sm space-y-4 text-sm">
                <h2 className="font-serif text-xl font-bold text-[#1c3d31]">
                  Tóm Tắt Đơn Đặt Phòng
                </h2>
                <div className="space-y-2 text-xs">
                  <Row label="Homestay" valueClass="text-right">
                    {booking.homestayName}
                  </Row>
                  <Row label="Phòng">
                    {booking.roomCode} ({booking.roomTypeName})
                  </Row>
                  <Row label="Lưu trú">
                    {formatDateVi(booking.checkIn)} → {formatDateVi(booking.checkOut)} (
                    {booking.nights} đêm)
                  </Row>
                  <Row label="Khách">{booking.guests} người</Row>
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
