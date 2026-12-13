"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Home,
  Loader2,
  Lock,
  Megaphone,
  Trash2,
  Unlock,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { AnalyticsSlot } from "@/components/analytics/AnalyticsSlot";
import { PortalShell } from "@/components/portal/PortalShell";
import { ApprovalStatusBadge, PayoutStatusBadge } from "@/components/ui/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatVnd } from "@/lib/format";
import type {
  ApprovalStatus,
  DiscountType,
  HomestaySummary,
  Payout,
  UserProfile,
  Voucher,
} from "@/types/api";

export default function AdminPortalPage() {
  const { user, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState("analytics");

  const [homestays, setHomestays] = useState<HomestaySummary[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [voucherForm, setVoucherForm] = useState({
    code: "",
    discountType: "PERCENT" as DiscountType,
    discountValue: "10",
    minOrder: "500000",
    usageLimit: "100",
    validFrom: "2026-01-01T00:00:00",
    validTo: "2026-12-31T23:59:59",
  });

  const [blogForm, setBlogForm] = useState({
    title: "",
    metaDesc: "",
    content: "",
  });

  const loadAdminData = useCallback(async () => {
    if (!user || user.role !== "ADMIN") return;
    setLoading(true);
    try {
      const [hRes, pRes, vRes, uRes] = await Promise.all([
        api.admin.homestays({ page: 0, size: 50 }),
        api.admin.payouts({ page: 0, size: 50 }),
        api.admin.vouchers(),
        api.admin.users({ page: 0, size: 50 }),
      ]);
      setHomestays(hRes.content);
      setPayouts(pRes.content);
      setVouchers(vRes);
      setUsers(uRes.content);
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Không tải được dữ liệu quản trị.",
      });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading && user?.role === "ADMIN") {
      loadAdminData();
    }
  }, [authLoading, user, loadAdminData]);

  const handleApproval = async (id: number, status: ApprovalStatus) => {
    setFeedback(null);
    try {
      await api.admin.updateApproval(id, status);
      setFeedback({ type: "ok", text: `Đã cập nhật trạng thái duyệt thành ${status}.` });
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Cập nhật thất bại.",
      });
    }
  };

  const handleReleasePayout = async (id: number) => {
    setFeedback(null);
    try {
      await api.admin.releasePayout(id);
      setFeedback({ type: "ok", text: "Đã xác nhận giải ngân 85% cho Host." });
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Giải ngân thất bại.",
      });
    }
  };

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await api.admin.createVoucher({
        code: voucherForm.code.trim().toUpperCase(),
        discountType: voucherForm.discountType,
        discountValue: Number(voucherForm.discountValue),
        minOrder: Number(voucherForm.minOrder),
        usageLimit: Number(voucherForm.usageLimit),
        validFrom: voucherForm.validFrom,
        validTo: voucherForm.validTo,
      });
      setVoucherForm({ ...voucherForm, code: "" });
      setFeedback({ type: "ok", text: "Đã tạo Voucher mới." });
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Tạo Voucher thất bại.",
      });
    }
  };

  const handleCreateBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await api.admin.createBlog({
        title: blogForm.title.trim(),
        metaDesc: blogForm.metaDesc.trim(),
        content: blogForm.content.trim(),
      });
      setBlogForm({ title: "", metaDesc: "", content: "" });
      setFeedback({ type: "ok", text: "Đã đăng bài viết cẩm nang SEO mới." });
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Đăng bài viết thất bại.",
      });
    }
  };

  const handleToggleLock = async (u: UserProfile) => {
    setFeedback(null);
    try {
      await api.admin.lockUser(u.id, !u.isLocked);
      setFeedback({
        type: "ok",
        text: !u.isLocked ? `Đã khóa tài khoản ${u.email}` : `Đã mở khóa ${u.email}`,
      });
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Không thể đổi trạng thái khóa.",
      });
    }
  };

  // Cho phép xem trước tab Analytics Tracking SDK ngay cả khi chưa đăng nhập Admin (hữu ích khi demo SV2/SV3)
  const isAdmin = user?.role === "ADMIN";
  const pendingHomestays = homestays.filter((h) => h.approvalStatus === "PENDING").length;
  const pendingPayouts = payouts.filter((p) => p.status === "PENDING").length;

  return (
    <PortalShell
      title="Admin Portal & BI Dashboard"
      subtitle="Quản trị hệ sinh thái AnGiangStay, duyệt Homestay, giải ngân Escrow 85/15, Marketing SEO & Analytics BI"
      roleLabel="ADMIN & BI"
      activeTab={activeTab}
      onTabChange={setActiveTab}
      navItems={[
        { id: "analytics", label: "Dashboard BI & Tracking", icon: BarChart3 },
        { id: "homestays", label: "Duyệt Homestay", icon: Home, badge: pendingHomestays },
        { id: "payouts", label: "Giải ngân Escrow", icon: Wallet, badge: pendingPayouts },
        { id: "marketing", label: "Voucher & Blog SEO", icon: Megaphone },
        { id: "users", label: "Tài khoản & Bảo mật", icon: Users },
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

      {activeTab === "analytics" ? (
        <AnalyticsSlot />
      ) : !authLoading && !isAdmin ? (
        <div className="bg-white rounded-3xl p-10 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-[#d4af37] mx-auto" />
          <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
            Yêu cầu quyền Quản trị viên (ADMIN)
          </h2>
          <p className="text-xs text-[#6b7280]">
            Đăng nhập tài khoản ADMIN để thao tác duyệt Homestay, giải ngân Escrow, quản lý Voucher/Blog và khóa tài khoản.
          </p>
          <Link href="/login?redirect=/admin" className="ag-btn-gold px-6 py-2.5 text-xs inline-block">
            Đăng nhập Admin
          </Link>
        </div>
      ) : loading ? (
        <div className="bg-white rounded-2xl p-12 flex flex-col items-center gap-2">
          <Loader2 className="w-7 h-7 animate-spin text-[#1c3d31]" />
          <span className="text-xs text-[#6b7280]">Đang tải dữ liệu quản trị...</span>
        </div>
      ) : activeTab === "homestays" ? (
        <div className="space-y-3">
          {homestays.map((h) => (
            <div
              key={h.id}
              className="bg-white rounded-2xl p-5 border border-black/5 shadow-sm flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-serif text-lg font-bold text-[#1c3d31]">{h.name}</span>
                  <ApprovalStatusBadge status={h.approvalStatus} />
                </div>
                <p className="text-xs text-[#6b7280] mt-0.5">
                  {h.zoneName} • Chủ nhà: {h.hostName} • {h.totalActiveRooms} phòng
                </p>
              </div>
              <div className="flex gap-2">
                {h.approvalStatus !== "APPROVED" && (
                  <button
                    type="button"
                    onClick={() => handleApproval(h.id, "APPROVED")}
                    className="ag-btn-forest px-4 py-2 text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt
                  </button>
                )}
                {h.approvalStatus !== "REJECTED" && (
                  <button
                    type="button"
                    onClick={() => handleApproval(h.id, "REJECTED")}
                    className="px-4 py-2 rounded-full border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Từ chối
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : activeTab === "payouts" ? (
        <div className="bg-white rounded-2xl border border-black/5 overflow-x-auto shadow-sm">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#f4efeb] text-[#1c3d31] uppercase">
              <tr>
                <th className="px-4 py-3">Đơn</th>
                <th className="px-4 py-3">Host</th>
                <th className="px-4 py-3 text-right">Doanh thu phòng</th>
                <th className="px-4 py-3 text-right">Trả Host (85%)</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {payouts.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono font-bold text-[#1c3d31]">{p.bookingCode}</td>
                  <td className="px-4 py-3">{p.hostName}</td>
                  <td className="px-4 py-3 text-right">{formatVnd(p.baseRoomAmount)}</td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-800">
                    {formatVnd(p.hostAmount)}
                  </td>
                  <td className="px-4 py-3">
                    <PayoutStatusBadge status={p.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {p.status === "PENDING" && (
                      <button
                        type="button"
                        onClick={() => handleReleasePayout(p.id)}
                        className="ag-btn-gold px-3.5 py-1.5 text-xs cursor-pointer"
                      >
                        Giải ngân
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : activeTab === "marketing" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Voucher CRUD */}
          <div className="lg:col-span-6 bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-4">
            <h2 className="font-serif text-xl font-bold text-[#1c3d31]">Quản Lý Voucher</h2>
            <form onSubmit={handleCreateVoucher} className="grid grid-cols-2 gap-2.5 text-xs">
              <input
                required
                placeholder="Mã Voucher (VD: SUMMER15)"
                value={voucherForm.code}
                onChange={(e) => setVoucherForm({ ...voucherForm, code: e.target.value })}
                className="rounded-xl border border-black/15 px-3 py-2 uppercase"
              />
              <select
                value={voucherForm.discountType}
                onChange={(e) =>
                  setVoucherForm({ ...voucherForm, discountType: e.target.value as DiscountType })
                }
                className="rounded-xl border border-black/15 px-3 py-2"
              >
                <option value="PERCENT">Phần trăm (%)</option>
                <option value="FIXED">Số tiền cố định (VNĐ)</option>
              </select>
              <input
                type="number"
                required
                placeholder="Giá trị giảm"
                value={voucherForm.discountValue}
                onChange={(e) => setVoucherForm({ ...voucherForm, discountValue: e.target.value })}
                className="rounded-xl border border-black/15 px-3 py-2"
              />
              <input
                type="number"
                required
                placeholder="Đơn tối thiểu (VNĐ)"
                value={voucherForm.minOrder}
                onChange={(e) => setVoucherForm({ ...voucherForm, minOrder: e.target.value })}
                className="rounded-xl border border-black/15 px-3 py-2"
              />
              <button type="submit" className="col-span-2 ag-btn-gold py-2.5 text-xs cursor-pointer">
                + Tạo Voucher
              </button>
            </form>

            <div className="space-y-2 pt-2">
              {vouchers.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#f4efeb]/70 text-xs"
                >
                  <div>
                    <strong className="font-mono text-[#1c3d31]">{v.code}</strong> —{" "}
                    {v.discountType === "PERCENT"
                      ? `${v.discountValue}%`
                      : formatVnd(v.discountValue)}{" "}
                    (Đã dùng {v.usedCount}/{v.usageLimit})
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.admin.deleteVoucher(v.id);
                      await loadAdminData();
                    }}
                    className="p-1.5 text-rose-700 hover:bg-rose-100 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Blog SEO Create */}
          <form
            onSubmit={handleCreateBlog}
            className="lg:col-span-6 bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-3 h-fit"
          >
            <h2 className="font-serif text-xl font-bold text-[#1c3d31]">
              Đăng Bài Cẩm Nang Du Lịch (SEO)
            </h2>
            <input
              required
              placeholder="Tiêu đề bài viết chuẩn SEO..."
              value={blogForm.title}
              onChange={(e) => setBlogForm({ ...blogForm, title: e.target.value })}
              className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              placeholder="Meta Description (tối đa 300 ký tự)..."
              value={blogForm.metaDesc}
              onChange={(e) => setBlogForm({ ...blogForm, metaDesc: e.target.value })}
              className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-xs"
            />
            <textarea
              required
              rows={6}
              placeholder="Nội dung cẩm nang du lịch An Giang..."
              value={blogForm.content}
              onChange={(e) => setBlogForm({ ...blogForm, content: e.target.value })}
              className="w-full rounded-xl border border-black/15 p-3.5 text-sm"
            />
            <button type="submit" className="w-full ag-btn-forest py-2.5 text-xs cursor-pointer">
              Xuất bản bài viết SEO
            </button>
          </form>
        </div>
      ) : (
        /* Tab Users */
        <div className="bg-white rounded-2xl border border-black/5 overflow-x-auto shadow-sm">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#f4efeb] text-[#1c3d31] uppercase">
              <tr>
                <th className="px-4 py-3">Họ tên</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Bảo mật</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold text-[#1c3d31]">{u.fullName}</td>
                  <td className="px-4 py-3">{u.email}</td>
                  <td className="px-4 py-3 font-mono font-bold">{u.role}</td>
                  <td className="px-4 py-3">
                    {u.isLocked ? (
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-semibold">
                        Đang khóa
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                        Hoạt động
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.role !== "ADMIN" && (
                      <button
                        type="button"
                        onClick={() => handleToggleLock(u)}
                        className="px-3 py-1.5 rounded-full border border-black/15 text-xs font-semibold hover:bg-[#f4efeb] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {u.isLocked ? (
                          <>
                            <Unlock className="w-3.5 h-3.5" /> Mở khóa
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" /> Khóa
                          </>
                        )}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PortalShell>
  );
}
