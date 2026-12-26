"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileText,
  KeyRound,
  Loader2,
  Star,
  User as UserIcon,
  XCircle,
} from "lucide-react";
import { EContractModal } from "@/components/booking/EContractModal";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Pagination } from "@/components/ui/Pagination";
import { BookingStatusBadge } from "@/components/ui/StatusBadge";
import { api, ApiError, setStoredToken } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatDateVi, formatVnd, isValidVnPhone, normalizeVnPhone } from "@/lib/format";
import type { Booking } from "@/types/api";

const PAGE_SIZE = 10;
const BTN = "px-4 py-2 text-xs inline-flex items-center gap-1.5";
const OUTLINE = `${BTN} rounded-full border font-semibold cursor-pointer`;
const INPUT =
  "w-full rounded-xl bg-[#f4efeb]/60 border border-black/10 px-3.5 py-2.5 text-sm text-[#1c3d31] focus:outline-none focus:border-[#1c3d31]";

const Panel = ({ children }: { children: React.ReactNode }) => (
  <div className="bg-white rounded-3xl p-10 text-center space-y-3 flex flex-col items-center">
    {children}
  </div>
);

type TabKey = "bookings" | "profile" | "password";

function AccountContent() {
  const searchParams = useSearchParams();
  const { user, loading: authLoading, refreshUser } = useAuth();
  const [tab, setTab] = useState<TabKey>("bookings");

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [page, setPage] = useState(1);
  const [totalBookings, setTotalBookings] = useState(0);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [contractBooking, setContractBooking] = useState<Booking | null>(null);
  const [reviewingId, setReviewingId] = useState<number | null>(() => {
    const q = Number(searchParams.get("review"));
    return Number.isInteger(q) && q > 0 ? q : null;
  });
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // Profile form state (#58)
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form state (#58)
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdErrors, setPwdErrors] = useState<Record<string, string>>({});
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || "");
      setPhone(user.phone || "");
    }
  }, [user]);

  const loadBookings = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.bookings.mine(page - 1, PAGE_SIZE);
      setBookings(res.content);
      setTotalBookings(res.totalElements);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Không tải được danh sách đơn đặt phòng.");
    } finally {
      setLoading(false);
    }
  }, [user, page]);

  useEffect(() => {
    if (authLoading) return;
    if (user) loadBookings();
    else setLoading(false);
  }, [authLoading, user, loadBookings]);

  const run = async (action: () => Promise<unknown>, okMessage: string, failMessage: string) => {
    setError(null);
    setMessage(null);
    try {
      await action();
      setMessage(okMessage);
      return true;
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : failMessage);
      return false;
    }
  };

  const handleCancel = async (id: number) => {
    if (!window.confirm("Bạn chắc chắn muốn hủy đơn đặt phòng này?")) return;
    if (
      await run(
        () => api.bookings.cancel(id),
        "Đã hủy đơn đặt phòng và cập nhật hoàn tiền theo chính sách.",
        "Hủy đơn thất bại.",
      )
    )
      await loadBookings();
  };

  const handleReviewSubmit = async (e: React.FormEvent, bookingId: number) => {
    e.preventDefault();
    setSubmittingReview(true);
    if (
      await run(
        () => api.reviews.create({ bookingId, rating, comment: comment.trim() }),
        "Cảm ơn bạn đã gửi đánh giá lưu trú!",
        "Gửi đánh giá thất bại.",
      )
    ) {
      setReviewingId(null);
      setComment("");
      setRating(5);
    }
    setSubmittingReview(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    const errs: Record<string, string> = {};
    const nameTrim = fullName.trim();
    const phoneNorm = normalizeVnPhone(phone.trim());
    if (nameTrim.length < 2) errs.fullName = "Họ và tên phải có ít nhất 2 ký tự.";
    if (!phoneNorm) errs.phone = "Vui lòng nhập số điện thoại.";
    else if (!isValidVnPhone(phoneNorm))
      errs.phone = "Số điện thoại phải gồm 10 số Việt Nam hợp lệ (VD: 0901234567).";
    setProfileErrors(errs);
    if (Object.keys(errs).length) return;

    setSavingProfile(true);
    try {
      await api.auth.updateMe({ fullName: nameTrim, phone: phoneNorm });
      await refreshUser();
      setMessage("Đã cập nhật thông tin tài khoản thành công.");
    } catch (err: unknown) {
      if (err instanceof ApiError && err.fieldErrors) setProfileErrors(err.fieldErrors);
      setError(err instanceof ApiError ? err.message : "Cập nhật thông tin thất bại.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    const errs: Record<string, string> = {};
    if (!currentPassword) errs.currentPassword = "Vui lòng nhập mật khẩu hiện tại.";
    if (newPassword.length < 8 || newPassword.length > 72)
      errs.newPassword = "Mật khẩu mới phải từ 8 đến 72 ký tự.";
    if (confirmPassword !== newPassword)
      errs.confirmPassword = "Xác nhận mật khẩu mới chưa khớp.";
    setPwdErrors(errs);
    if (Object.keys(errs).length) return;

    setSavingPwd(true);
    try {
      const res = await api.auth.changePassword({ currentPassword, newPassword });
      if (res?.accessToken) setStoredToken(res.accessToken);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMessage("Đã đổi mật khẩu thành công.");
    } catch (err: unknown) {
      if (err instanceof ApiError && err.fieldErrors) setPwdErrors(err.fieldErrors);
      setError(err instanceof ApiError ? err.message : "Đổi mật khẩu thất bại.");
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4efeb]">
      <SiteHeader solid />
      <main className="flex-1 pt-28 pb-16 px-4">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="bg-[#1c3d31] text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <span className="w-14 h-14 rounded-2xl bg-[#d4af37] text-[#122a21] flex items-center justify-center font-serif text-xl font-bold shrink-0">
                {user ? user.fullName.slice(0, 1).toUpperCase() : <UserIcon className="w-6 h-6" />}
              </span>
              <div className="min-w-0">
                <h1 className="font-serif text-2xl sm:text-3xl font-bold truncate">
                  {user ? user.fullName : "Tài khoản của tôi"}
                </h1>
                {user && (
                  <p className="text-xs text-white/75 mt-0.5 truncate">
                    {user.email} • {user.phone}
                  </p>
                )}
              </div>
            </div>
            <Link href="/homestays" className="ag-btn-gold px-5 py-2.5 text-xs text-center shrink-0">
              + Đặt thêm Homestay
            </Link>
          </div>

          {!authLoading && !user ? (
            <Panel>
              <p className="font-serif text-xl font-bold text-[#1c3d31]">
                Vui lòng đăng nhập để xem đơn đặt phòng
              </p>
              <Link
                href={`/login?redirect=${encodeURIComponent("/account")}`}
                className="ag-btn-gold px-6 py-2.5 text-sm inline-block"
              >
                Đăng nhập ngay
              </Link>
            </Panel>
          ) : (
            <>
              <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-black/5 shadow-sm">
                {[
                  { key: "bookings" as TabKey, label: `Đơn đặt phòng (${totalBookings})`, icon: Calendar },
                  { key: "profile" as TabKey, label: "Thông tin tài khoản", icon: UserIcon },
                  { key: "password" as TabKey, label: "Đổi mật khẩu", icon: KeyRound },
                ].map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setTab(key);
                      setError(null);
                      setMessage(null);
                    }}
                    className={clsx(
                      "px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                      tab === key
                        ? "bg-[#1c3d31] text-[#f0d870]"
                        : "text-[#374151] hover:bg-[#f4efeb]",
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </button>
                ))}
              </div>

              {message && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{message}</span>
                </div>
              )}
              {error && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {tab === "profile" ? (
                <form
                  onSubmit={handleSaveProfile}
                  className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-4 max-w-xl"
                >
                  <h2 className="font-serif text-xl font-bold text-[#1c3d31]">
                    Cập nhật thông tin cá nhân
                  </h2>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#374151]">Email</label>
                    <input
                      type="email"
                      value={user?.email ?? ""}
                      disabled
                      className={`${INPUT} opacity-65 cursor-not-allowed`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="acc-fullname" className="text-xs font-semibold text-[#374151]">
                      Họ và tên
                    </label>
                    <input
                      id="acc-fullname"
                      type="text"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        setProfileErrors((p) => ({ ...p, fullName: "" }));
                      }}
                      className={clsx(INPUT, profileErrors.fullName && "border-rose-500")}
                    />
                    {profileErrors.fullName && (
                      <p className="text-xs text-rose-700">{profileErrors.fullName}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="acc-phone" className="text-xs font-semibold text-[#374151]">
                      Số điện thoại
                    </label>
                    <input
                      id="acc-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        setProfileErrors((p) => ({ ...p, phone: "" }));
                      }}
                      className={clsx(INPUT, profileErrors.phone && "border-rose-500")}
                    />
                    {profileErrors.phone && (
                      <p className="text-xs text-rose-700">{profileErrors.phone}</p>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="ag-btn-gold px-6 py-2.5 text-xs cursor-pointer disabled:opacity-60"
                  >
                    {savingProfile ? "Đang lưu..." : "Lưu thay đổi"}
                  </button>
                </form>
              ) : tab === "password" ? (
                <form
                  onSubmit={handleChangePassword}
                  className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-4 max-w-xl"
                >
                  <h2 className="font-serif text-xl font-bold text-[#1c3d31]">Đổi mật khẩu</h2>
                  <div className="space-y-1">
                    <label htmlFor="acc-cur-pwd" className="text-xs font-semibold text-[#374151]">
                      Mật khẩu hiện tại
                    </label>
                    <input
                      id="acc-cur-pwd"
                      type="password"
                      value={currentPassword}
                      onChange={(e) => {
                        setCurrentPassword(e.target.value);
                        setPwdErrors((p) => ({ ...p, currentPassword: "" }));
                      }}
                      className={clsx(INPUT, pwdErrors.currentPassword && "border-rose-500")}
                    />
                    {pwdErrors.currentPassword && (
                      <p className="text-xs text-rose-700">{pwdErrors.currentPassword}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="acc-new-pwd" className="text-xs font-semibold text-[#374151]">
                      Mật khẩu mới (tối thiểu 8 ký tự)
                    </label>
                    <input
                      id="acc-new-pwd"
                      type="password"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        setPwdErrors((p) => ({ ...p, newPassword: "" }));
                      }}
                      className={clsx(INPUT, pwdErrors.newPassword && "border-rose-500")}
                    />
                    {pwdErrors.newPassword && (
                      <p className="text-xs text-rose-700">{pwdErrors.newPassword}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="acc-cfm-pwd" className="text-xs font-semibold text-[#374151]">
                      Xác nhận mật khẩu mới
                    </label>
                    <input
                      id="acc-cfm-pwd"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setPwdErrors((p) => ({ ...p, confirmPassword: "" }));
                      }}
                      className={clsx(INPUT, pwdErrors.confirmPassword && "border-rose-500")}
                    />
                    {pwdErrors.confirmPassword && (
                      <p className="text-xs text-rose-700">{pwdErrors.confirmPassword}</p>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={savingPwd}
                    className="ag-btn-gold px-6 py-2.5 text-xs cursor-pointer disabled:opacity-60"
                  >
                    {savingPwd ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
                  </button>
                </form>
              ) : loading ? (
                <Panel>
                  <Loader2 className="w-7 h-7 animate-spin text-[#1c3d31]" />
                  <span className="text-xs text-[#6b7280]">Đang tải lịch sử đặt phòng...</span>
                </Panel>
              ) : bookings.length === 0 ? (
                <Panel>
                  <p className="font-serif text-xl font-bold text-[#1c3d31]">
                    Bạn chưa có đơn đặt phòng nào
                  </p>
                  <Link
                    href="/homestays"
                    className="ag-btn-forest px-5 py-2.5 text-xs inline-block"
                  >
                    Tìm Homestay ngay
                  </Link>
                </Panel>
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
                              {formatDateVi(b.checkIn)} → {formatDateVi(b.checkOut)} ({b.nights}{" "}
                              đêm)
                            </span>
                          </p>
                        </div>
                        <span className="text-lg font-bold text-[#1c3d31]">
                          {formatVnd(b.totalAmount)}
                        </span>
                      </div>

                      <div className="pt-3 border-t border-black/5 flex flex-wrap items-center gap-2.5">
                        {b.status === "PENDING_HOLD" && (
                          <Link href={`/checkout/${b.id}`} className={`ag-btn-gold ${BTN}`}>
                            <CreditCard className="w-3.5 h-3.5" />
                            Thanh toán VietQR
                          </Link>
                        )}
                        {(b.status === "CONFIRMED" || b.status === "COMPLETED") && (
                          <button
                            type="button"
                            onClick={() => setContractBooking(b)}
                            className={`ag-btn-forest ${BTN} cursor-pointer`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Hợp đồng PDF & QR Check-in
                          </button>
                        )}
                        {(b.status === "PENDING_HOLD" || b.status === "CONFIRMED") && (
                          <button
                            type="button"
                            onClick={() => handleCancel(b.id)}
                            className={`${OUTLINE} border-rose-200 text-rose-700 hover:bg-rose-50`}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Hủy đơn
                          </button>
                        )}
                        {b.status === "COMPLETED" && (
                          <button
                            type="button"
                            onClick={() => setReviewingId(reviewingId === b.id ? null : b.id)}
                            className={`${OUTLINE} border-[#d4af37] text-[#1c3d31] hover:bg-[#f4efeb]`}
                          >
                            <Star className="w-3.5 h-3.5 text-[#d4af37]" />
                            Viết đánh giá
                          </button>
                        )}
                      </div>

                      {reviewingId === b.id && b.status === "COMPLETED" && (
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
                                  className={`w-5 h-5 ${n <= rating ? "fill-[#d4af37] text-[#d4af37]" : "text-stone-400"}`}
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
                  {totalBookings > PAGE_SIZE && (
                    <Pagination
                      page={page}
                      limit={PAGE_SIZE}
                      total={totalBookings}
                      onPageChange={setPage}
                      summaryLabel="đơn đặt phòng"
                    />
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>
      <EContractModal booking={contractBooking} onClose={() => setContractBooking(null)} />
      <SiteFooter />
    </div>
  );
}

export default function CustomerAccountPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f4efeb]" />}>
      <AccountContent />
    </Suspense>
  );
}
