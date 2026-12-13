"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  FileText,
  Home,
  Loader2,
  Lock,
  Plus,
  Unlock,
  Wallet,
} from "lucide-react";
import { EContractModal } from "@/components/booking/EContractModal";
import { PortalShell } from "@/components/portal/PortalShell";
import {
  ApprovalStatusBadge,
  BookingStatusBadge,
  PayoutStatusBadge,
} from "@/components/ui/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatDateVi, formatVnd, toIsoDate } from "@/lib/format";
import type { Booking, HomestayDetail, HomestaySummary, Payout } from "@/types/api";

export default function HostPortalPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState("bookings");

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [homestays, setHomestays] = useState<HomestaySummary[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<HomestayDetail | null>(null);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [contractBooking, setContractBooking] = useState<Booking | null>(null);

  // Form tạo Homestay mới
  const [newHs, setNewHs] = useState({ zoneId: "1", name: "", lat: "10.6820", lng: "105.0860" });
  // Form khóa lịch phòng
  const [lockForm, setLockForm] = useState({
    roomId: "",
    startDate: toIsoDate(new Date()),
    endDate: toIsoDate(new Date()),
    reason: "Bảo trì phòng / Khách vãng lai",
  });

  const loadAll = useCallback(async () => {
    if (!user || (user.role !== "HOST" && user.role !== "ADMIN")) return;
    setLoading(true);
    try {
      const [bRes, hRes, pRes] = await Promise.all([
        api.host.bookings(0, 30),
        api.host.homestays(),
        api.host.payouts(0, 30),
      ]);
      setBookings(bRes.content);
      setHomestays(hRes);
      setPayouts(pRes.content);
      if (hRes.length > 0 && !selectedDetail) {
        const detail = await api.host.homestayDetail(hRes[0].id);
        setSelectedDetail(detail);
      }
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Không tải được dữ liệu Portal Host.",
      });
    } finally {
      setLoading(false);
    }
  }, [user, selectedDetail]);

  useEffect(() => {
    if (!authLoading && user && (user.role === "HOST" || user.role === "ADMIN")) {
      loadAll();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, user, loadAll]);

  const runBookingAction = async (
    id: number,
    action: "checkIn" | "checkOut" | "noShow",
    okText: string
  ) => {
    setFeedback(null);
    try {
      await api.host[action](id);
      setFeedback({ type: "ok", text: okText });
      await loadAll();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Thao tác thất bại.",
      });
    }
  };

  const handleCreateHomestay = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await api.host.createHomestay({
        zoneId: Number(newHs.zoneId),
        name: newHs.name.trim(),
        lat: Number(newHs.lat),
        lng: Number(newHs.lng),
      });
      setNewHs({ ...newHs, name: "" });
      setFeedback({ type: "ok", text: "Đã tạo Homestay mới (chờ Admin duyệt)." });
      await loadAll();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Tạo Homestay thất bại.",
      });
    }
  };

  const handleLockRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lockForm.roomId) return;
    setFeedback(null);
    try {
      await api.host.lockRoom(Number(lockForm.roomId), {
        startDate: lockForm.startDate,
        endDate: lockForm.endDate,
        reason: lockForm.reason.trim(),
      });
      setFeedback({ type: "ok", text: "Đã khóa lịch phòng thành công." });
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Khóa lịch thất bại.",
      });
    }
  };

  const handleUnlockDate = async () => {
    if (!lockForm.roomId || !lockForm.startDate) return;
    setFeedback(null);
    try {
      await api.host.unlockRoom(Number(lockForm.roomId), lockForm.startDate);
      setFeedback({ type: "ok", text: `Đã mở khóa ngày ${lockForm.startDate}.` });
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Mở khóa thất bại.",
      });
    }
  };

  if (!authLoading && (!user || (user.role !== "HOST" && user.role !== "ADMIN"))) {
    return (
      <div className="min-h-screen bg-[#f4efeb] flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md text-center space-y-4 shadow-lg">
          <AlertCircle className="w-10 h-10 text-[#d4af37] mx-auto" />
          <h1 className="font-serif text-2xl font-bold text-[#1c3d31]">
            Khu vực dành cho Chủ Homestay (HOST)
          </h1>
          <p className="text-xs text-[#6b7280]">
            Vui lòng đăng nhập bằng tài khoản có vai trò HOST hoặc ADMIN để quản lý phòng, Check-in/Check-out và đối soát 85/15.
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/login?redirect=/host" className="ag-btn-gold px-5 py-2.5 text-xs">
              Đăng nhập
            </Link>
            <Link href="/" className="ag-btn-forest px-5 py-2.5 text-xs">
              Về trang chủ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pendingCheckins = bookings.filter((b) => b.status === "CONFIRMED").length;
  const totalHostIncome = payouts.reduce((s, p) => s + Number(p.hostAmount || 0), 0);

  return (
    <PortalShell
      title="Portal Chủ Homestay (Host)"
      subtitle="Tự vận hành Check-in/Check-out, quản lý phòng, khóa lịch chống trùng và theo dõi đối soát Escrow 85/15"
      roleLabel="HOST OPERATIONS"
      activeTab={activeTab}
      onTabChange={setActiveTab}
      navItems={[
        { id: "bookings", label: "Đơn phòng & Check-in", icon: CalendarCheck, badge: pendingCheckins },
        { id: "homestays", label: "Homestay & Khóa lịch", icon: Home },
        { id: "payouts", label: "Đối soát Escrow 85/15", icon: Wallet },
      ]}
    >
      {feedback && (
        <div
          className={`mb-5 p-4 rounded-2xl text-xs font-medium border ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl p-12 flex flex-col items-center gap-2">
          <Loader2 className="w-7 h-7 animate-spin text-[#1c3d31]" />
          <span className="text-xs text-[#6b7280]">Đang tải dữ liệu Host...</span>
        </div>
      ) : activeTab === "bookings" ? (
        <div className="space-y-4">
          {bookings.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center text-sm text-[#6b7280]">
              Chưa có đơn đặt phòng nào cho Homestay của bạn.
            </div>
          ) : (
            bookings.map((b) => (
              <div
                key={b.id}
                className="bg-white rounded-2xl p-5 border border-black/5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold bg-[#f4efeb] text-[#1c3d31] px-2.5 py-0.5 rounded">
                      {b.bookingCode}
                    </span>
                    <BookingStatusBadge status={b.status} />
                  </div>
                  <div className="font-serif text-lg font-bold text-[#1c3d31]">
                    {b.homestayName} — Phòng {b.roomCode}
                  </div>
                  <div className="text-xs text-[#6b7280]">
                    Khách: <strong>{b.customerName}</strong> ({b.customerPhone}) •{" "}
                    {formatDateVi(b.checkIn)} → {formatDateVi(b.checkOut)} ({b.nights} đêm) •{" "}
                    <strong className="text-[#1c3d31]">{formatVnd(b.totalAmount)}</strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setContractBooking(b)}
                    className="px-3.5 py-2 rounded-full border border-black/15 text-xs font-semibold text-[#1c3d31] hover:bg-[#f4efeb] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" /> Hợp đồng
                  </button>
                  {b.status === "CONFIRMED" && !b.checkedInAt && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          runBookingAction(b.id, "checkIn", `Đã Check-in đơn ${b.bookingCode}`)
                        }
                        className="ag-btn-gold px-4 py-2 text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Xác nhận Check-in
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runBookingAction(b.id, "noShow", `Đã ghi nhận No-show đơn ${b.bookingCode}`)
                        }
                        className="px-3.5 py-2 rounded-full border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 cursor-pointer"
                      >
                        No-show
                      </button>
                    </>
                  )}
                  {b.status === "CONFIRMED" && b.checkedInAt && !b.checkedOutAt && (
                    <button
                      type="button"
                      onClick={() =>
                        runBookingAction(
                          b.id,
                          "checkOut",
                          `Đã Check-out đơn ${b.bookingCode} & tạo đối soát 85/15`
                        )
                      }
                      className="ag-btn-forest px-4 py-2 text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Check-out & Đối soát
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : activeTab === "homestays" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-serif text-xl font-bold text-[#1c3d31]">
              Homestay Của Bạn ({homestays.length})
            </h2>
            {homestays.map((h) => (
              <div
                key={h.id}
                className="bg-white rounded-2xl p-5 border border-black/5 shadow-sm flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-serif font-bold text-[#1c3d31]">{h.name}</span>
                    <ApprovalStatusBadge status={h.approvalStatus} />
                  </div>
                  <p className="text-xs text-[#6b7280] mt-1">
                    {h.zoneName} • {h.totalActiveRooms} phòng • Giá từ {formatVnd(h.minBasePrice)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const detail = await api.host.homestayDetail(h.id);
                    setSelectedDetail(detail);
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-[#f4efeb] text-xs font-semibold text-[#1c3d31] hover:bg-[#1c3d31] hover:text-white transition-colors cursor-pointer"
                >
                  Xem phòng
                </button>
              </div>
            ))}

            {/* Khóa / Mở khóa lịch phòng */}
            <form
              onSubmit={handleLockRoom}
              className="bg-white rounded-2xl p-5 border border-black/5 shadow-sm space-y-3"
            >
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#d4af37]" />
                <h3 className="font-serif text-lg font-bold text-[#1c3d31]">
                  Khóa / Mở Khóa Lịch Phòng (Tránh Trùng Khách Vãng Lai)
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <select
                  required
                  value={lockForm.roomId}
                  onChange={(e) => setLockForm({ ...lockForm, roomId: e.target.value })}
                  className="rounded-xl border border-black/15 px-3 py-2"
                >
                  <option value="">Chọn phòng cần khóa...</option>
                  {selectedDetail?.roomTypes.flatMap((rt) =>
                    rt.rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {selectedDetail.name} — {r.roomCode} ({rt.name})
                      </option>
                    ))
                  )}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Lý do khóa lịch"
                  value={lockForm.reason}
                  onChange={(e) => setLockForm({ ...lockForm, reason: e.target.value })}
                  className="rounded-xl border border-black/15 px-3 py-2"
                />
                <input
                  type="date"
                  required
                  value={lockForm.startDate}
                  onChange={(e) => setLockForm({ ...lockForm, startDate: e.target.value })}
                  className="rounded-xl border border-black/15 px-3 py-2"
                />
                <input
                  type="date"
                  value={lockForm.endDate}
                  onChange={(e) => setLockForm({ ...lockForm, endDate: e.target.value })}
                  className="rounded-xl border border-black/15 px-3 py-2"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="ag-btn-forest px-4 py-2 text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" /> Khóa ngày chọn
                </button>
                <button
                  type="button"
                  onClick={handleUnlockDate}
                  className="px-4 py-2 rounded-full border border-black/15 text-xs font-semibold text-[#1c3d31] hover:bg-[#f4efeb] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" /> Mở khóa ngày bắt đầu
                </button>
              </div>
            </form>
          </div>

          {/* Đăng ký thêm Homestay */}
          <form
            onSubmit={handleCreateHomestay}
            className="lg:col-span-5 bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-3 h-fit"
          >
            <div className="flex items-center gap-2">
              <Plus className="w-5 h-5 text-[#d4af37]" />
              <h3 className="font-serif text-lg font-bold text-[#1c3d31]">
                Thêm Homestay Mới
              </h3>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-[#1c3d31] block mb-1">Phân khu</label>
                <select
                  value={newHs.zoneId}
                  onChange={(e) => setNewHs({ ...newHs, zoneId: e.target.value })}
                  className="w-full rounded-xl border border-black/15 px-3 py-2"
                >
                  <option value="1">1. Châu Đốc — Núi Sam</option>
                  <option value="2">2. Tịnh Biên — Rừng Tràm Trà Sư</option>
                  <option value="3">3. Tri Tôn — Hồ Tà Pạ</option>
                  <option value="4">4. Long Xuyên — Cù Lao Ông Hổ</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-[#1c3d31] block mb-1">Tên Homestay</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Vườn Xoài Thất Sơn Homestay"
                  value={newHs.name}
                  onChange={(e) => setNewHs({ ...newHs, name: e.target.value })}
                  className="w-full rounded-xl border border-black/15 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold text-[#1c3d31] block mb-1">Vĩ độ (Lat)</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={newHs.lat}
                    onChange={(e) => setNewHs({ ...newHs, lat: e.target.value })}
                    className="w-full rounded-xl border border-black/15 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#1c3d31] block mb-1">Kinh độ (Lng)</label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={newHs.lng}
                    onChange={(e) => setNewHs({ ...newHs, lng: e.target.value })}
                    className="w-full rounded-xl border border-black/15 px-3 py-2"
                  />
                </div>
              </div>
              <button type="submit" className="w-full ag-btn-gold py-2.5 text-xs cursor-pointer">
                Gửi duyệt Homestay mới
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Tab Payouts 85/15 */
        <div className="space-y-5">
          <div className="bg-[#1c3d31] text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-wider text-[#f0d870]">
                Tổng doanh thu thực nhận Host (85% tiền phòng)
              </span>
              <div className="font-serif text-3xl font-bold mt-1">
                {formatVnd(totalHostIncome)}
              </div>
            </div>
            <span className="text-xs px-3 py-1.5 rounded-full bg-white/10">
              {payouts.length} kỳ đối soát Escrow
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-black/5 overflow-x-auto shadow-sm">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#f4efeb] text-[#1c3d31] uppercase">
                <tr>
                  <th className="px-4 py-3">Mã đơn</th>
                  <th className="px-4 py-3">Loại</th>
                  <th className="px-4 py-3 text-right">Doanh thu phòng</th>
                  <th className="px-4 py-3 text-right">Hoa hồng 15%</th>
                  <th className="px-4 py-3 text-right">Host nhận (85%)</th>
                  <th className="px-4 py-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-mono font-bold text-[#1c3d31]">
                      {p.bookingCode}
                    </td>
                    <td className="px-4 py-3">{p.payoutType}</td>
                    <td className="px-4 py-3 text-right">{formatVnd(p.baseRoomAmount)}</td>
                    <td className="px-4 py-3 text-right text-[#6b7280]">
                      -{formatVnd(p.platformCommission)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-800">
                      {formatVnd(p.hostAmount)}
                    </td>
                    <td className="px-4 py-3">
                      <PayoutStatusBadge status={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EContractModal
        booking={contractBooking}
        onClose={() => setContractBooking(null)}
      />
    </PortalShell>
  );
}
