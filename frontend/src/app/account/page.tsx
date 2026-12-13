"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  CreditCard,
  FileText,
  Loader2,
  Star,
  User as UserIcon,
  XCircle,
} from "lucide-react";
import { EContractModal } from "@/components/booking/EContractModal";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { BookingStatusBadge } from "@/components/ui/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatDateVi, formatVnd } from "@/lib/format";
import type { Booking } from "@/types/api";

export default function CustomerAccountPage() {
  const { user, loading: authLoading } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [contractBooking, setContractBooking] = useState<Booking | null>(null);

  // Review inline form state
  const [reviewingId, setReviewingId] = useState<number | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadBookings = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.bookings.mine(0, 30);
      setBookings(res.content);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Không tải được danh sách đơn đặt phòng.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading && user) {
      loadBookings();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, user, loadBookings]);

  const handleCancel = async (id: number) => {
    if (!window.confirm("Bạn chắc chắn muốn hủy đơn đặt phòng này?")) return;
    setError(null);
    setMessage(null);
    try {
      await api.bookings.cancel(id);
      setMessage("Đã hủy đơn đặt phòng và cập nhật hoàn tiền theo chính sách.");
      await loadBookings();
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Hủy đơn thất bại.");
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent, bookingId: number) => {
    e.preventDefault();
    setSubmittingReview(true);
    setError(null);
    setMessage(null);
    try {
      await api.reviews.create({ bookingId, rating, comment: comment.trim() });
      setMessage("Cảm ơn bạn đã gửi đánh giá lưu trú!");
      setReviewingId(null);
      setComment("");
      setRating(5);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Gửi đánh giá thất bại.");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4efeb]">
      <SiteHeader solid />

      <main className="flex-1 pt-28 pb-16 px-4">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Header */}
          <div className="bg-[#1c3d31] text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="w-14 h-14 rounded-2xl bg-[#d4af37] text-[#122a21] flex items-center justify-center font-serif text-xl font-bold shrink-0">
                {user ? user.fullName.slice(0, 1).toUpperCase() : <UserIcon className="w-6 h-6" />}
              </span>
              <div>
                <span className="text-xs uppercase tracking-wider text-[#f0d870] font-semibold">
                  Portal Khách hàng
                </span>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold">
                  {user ? user.fullName : "Tài khoản của tôi"}
                </h1>
                {user && (
                  <p className="text-xs text-white/75 mt-0.5">
                    {user.email} • {user.phone}
                  </p>
                )}
              </div>
            </div>
            <Link href="/homestays" className="ag-btn-gold px-5 py-2.5 text-xs text-center">
              + Đặt thêm Homestay
            </Link>
          </div>

          {!authLoading && !user ? (
            <div className="bg-white rounded-3xl p-10 text-center space-y-4">
              <p className="font-serif text-xl font-bold text-[#1c3d31]">
                Vui lòng đăng nhập để xem đơn đặt phòng & hợp đồng PDF
              </p>
              <Link href="/login?redirect=/account" className="ag-btn-gold px-6 py-2.5 text-sm inline-block">
                Đăng nhập ngay
              </Link>
            </div>
          ) : (
            <>
              {message && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
                  {message}
                </div>
              )}
              {error && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {loading ? (
                <div className="bg-white rounded-3xl p-12 flex flex-col items-center gap-2">
                  <Loader2 className="w-7 h-7 animate-spin text-[#1c3d31]" />
                  <span className="text-xs text-[#6b7280]">Đang tải lịch sử đặt phòng...</span>
                </div>
              ) : bookings.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 text-center space-y-3">
                  <p className="font-serif text-xl font-bold text-[#1c3d31]">
                    Bạn chưa có đơn đặt phòng nào
                  </p>
                  <p className="text-xs text-[#6b7280]">
                    Khám phá 15 homestay tại 4 phân khu An Giang để bắt đầu chuyến đi của bạn.
                  </p>
                  <Link href="/homestays" className="ag-btn-forest px-5 py-2.5 text-xs inline-block">
                    Tìm Homestay ngay
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {bookings.map((b) => (
                    <div
                      key={b.id}
                      className="bg-white rounded-2xl p-5 sm:p-6 border border-black/5 shadow-sm space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-[#1c3d31] bg-[#f4efeb] px-2.5 py-1 rounded-lg">
                              {b.bookingCode}
                            </span>
                            <BookingStatusBadge status={b.status} />
                          </div>
                          <Link
                            href={`/homestays/${b.homestaySlug}`}
                            className="font-serif text-xl font-bold text-[#1c3d31] hover:text-[#d4af37] mt-1.5 block"
                          >
                            {b.homestayName}
                          </Link>
                          <p className="text-xs text-[#6b7280] mt-0.5 flex items-center gap-2 flex-wrap">
                            <span>
                              Phòng <strong>{b.roomCode}</strong> ({b.roomTypeName})
                            </span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5" />
                              {formatDateVi(b.checkIn)} → {formatDateVi(b.checkOut)} ({b.nights} đêm)
                            </span>
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="text-[11px] text-[#6b7280] block">Tổng thanh toán</span>
                          <span className="text-lg font-bold text-[#1c3d31]">
                            {formatVnd(b.totalAmount)}
                          </span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="pt-3 border-t border-black/5 flex flex-wrap items-center gap-2.5">
                        {b.status === "PENDING_HOLD" && (
                          <Link
                            href={`/checkout/${b.id}`}
                            className="ag-btn-gold px-4 py-2 text-xs inline-flex items-center gap-1.5"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Thanh toán VietQR
                          </Link>
                        )}
                        {(b.status === "CONFIRMED" || b.status === "COMPLETED") && (
                          <button
                            type="button"
                            onClick={() => setContractBooking(b)}
                            className="ag-btn-forest px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Hợp đồng PDF & QR Check-in
                          </button>
                        )}
                        {(b.status === "PENDING_HOLD" || b.status === "CONFIRMED") && (
                          <button
                            type="button"
                            onClick={() => handleCancel(b.id)}
                            className="px-4 py-2 rounded-full border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Hủy đơn
                          </button>
                        )}
                        {b.status === "COMPLETED" && (
                          <button
                            type="button"
                            onClick={() =>
                              setReviewingId(reviewingId === b.id ? null : b.id)
                            }
                            className="px-4 py-2 rounded-full border border-[#d4af37] text-[#1c3d31] hover:bg-[#f4efeb] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5 text-[#d4af37]" />
                            Viết đánh giá
                          </button>
                        )}
                      </div>

                      {/* Review Form */}
                      {reviewingId === b.id && (
                        <form
                          onSubmit={(e) => handleReviewSubmit(e, b.id)}
                          className="p-4 rounded-2xl bg-[#f4efeb] space-y-3"
                        >
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#1c3d31]">
                            <span>Đánh giá sao:</span>
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setRating(n)}
                                className="cursor-pointer"
                              >
                                <Star
                                  className={`w-5 h-5 ${
                                    n <= rating
                                      ? "fill-[#d4af37] text-[#d4af37]"
                                      : "text-stone-400"
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                          <textarea
                            required
                            rows={3}
                            placeholder="Chia sẻ trải nghiệm thực tế của bạn tại Homestay..."
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            className="w-full rounded-xl bg-white border border-black/10 p-3 text-sm focus:outline-none focus:border-[#1c3d31]"
                          />
                          <button
                            type="submit"
                            disabled={submittingReview}
                            className="ag-btn-gold px-5 py-2 text-xs cursor-pointer disabled:opacity-60"
                          >
                            {submittingReview ? "Đang gửi..." : "Gửi đánh giá"}
                          </button>
                        </form>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <EContractModal
        booking={contractBooking}
        onClose={() => setContractBooking(null)}
      />
      <SiteFooter />
    </div>
  );
}
