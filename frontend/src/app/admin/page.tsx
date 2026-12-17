"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import {
  AlertCircle,
  BarChart3,
  Check,
  CheckCircle2,
  ExternalLink,
  Home,
  Lock,
  MapPin,
  Megaphone,
  Search,
  Sparkles,
  Trash2,
  Unlock,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { AnalyticsSlot } from "@/components/analytics/AnalyticsSlot";
import { PortalShell } from "@/components/portal/PortalShell";
import { Pagination } from "@/components/ui/Pagination";
import { ApprovalStatusBadge, PayoutStatusBadge } from "@/components/ui/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatVnd } from "@/lib/format";
import { getHomestayImage, handleImageFallback } from "@/lib/media";
import { DEFAULT_PAGE_SIZE, parsePaginationParams } from "@/lib/pagination";
import type {
  ApprovalStatus,
  DiscountType,
  HomestaySummary,
  Payout,
  PayoutStatus,
  Role,
  UserProfile,
  Voucher,
  ZoneCode,
} from "@/types/api";

const VALID_TABS = new Set(["analytics", "homestays", "payouts", "marketing", "users"]);
const MAX_RECOMMENDED_HOMESTAYS = 5;

const TAB_TITLES: Record<string, string> = {
  analytics: "Thống kê & Hiệu suất",
  homestays: "Duyệt Homestay",
  payouts: "Giải ngân Chủ nhà",
  marketing: "Voucher & Cẩm nang",
  users: "Quản lý Tài khoản",
};

const ROLE_LABELS: Record<Role, string> = {
  CUSTOMER: "Khách hàng",
  HOST: "Chủ nhà",
  ADMIN: "Quản trị viên",
};

const ZONE_OPTIONS: { code: ZoneCode; label: string; keywords: string[] }[] = [
  { code: "CHAU_DOC", label: "Châu Đốc", keywords: ["châu đốc", "chau doc", "miếu bà", "vía bà", "núi sam"] },
  { code: "TINH_BIEN", label: "Tịnh Biên", keywords: ["tịnh biên", "tinh bien", "trà sư", "tra su", "núi cấm", "nui cam"] },
  { code: "TRI_TON", label: "Tri Tôn", keywords: ["tri tôn", "tri ton", "tà pạ", "ta pa", "thốt nốt", "ô thum"] },
  { code: "LONG_XUYEN", label: "Long Xuyên", keywords: ["long xuyên", "long xuyen", "chợ nổi", "cù lao ông hổ"] },
];

function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="bg-white rounded-2xl border border-black/10 divide-y divide-black/5 overflow-hidden">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="p-4 flex items-center justify-between gap-4 animate-pulse">
          <div className="space-y-2 flex-1">
            <div className="h-4 w-48 rounded bg-black/10" />
            <div className="h-3 w-72 rounded bg-black/5" />
          </div>
          <div className="h-8 w-24 rounded-full bg-black/10 shrink-0" />
        </div>
      ))}
    </div>
  );
}

function AdminPortalContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawTab = searchParams.get("tab") || "analytics";
  const activeTab = VALID_TABS.has(rawTab) ? rawTab : "analytics";

  const { page, limit, apiPage } = parsePaginationParams(searchParams, DEFAULT_PAGE_SIZE);
  const urlQuery = searchParams.get("q") || "";
  const urlStatus = searchParams.get("status") || "";
  const urlZone = searchParams.get("zone") || "";
  const urlRole = searchParams.get("role") || "";
  const urlLock = searchParams.get("lock") || "";

  const [searchInput, setSearchInput] = useState(urlQuery);

  useEffect(() => {
    setSearchInput(urlQuery);
  }, [urlQuery]);

  const updateUrlParams = useCallback(
    (updates: Record<string, string | number | null | undefined>, resetPage = false) => {
      const next = new URLSearchParams(searchParams.toString());
      if (resetPage) {
        next.set("page", "1");
      }
      Object.entries(updates).forEach(([key, val]) => {
        if (val === null || val === undefined || val === "") {
          next.delete(key);
        } else {
          next.set(key, String(val));
        }
      });
      const qs = next.toString();
      router.replace(qs ? `/admin?${qs}` : "/admin", { scroll: false });
    },
    [router, searchParams]
  );

  const handleTabChange = useCallback(
    (nextTab: string, presetStatus?: string) => {
      const next = new URLSearchParams();
      next.set("tab", nextTab);
      if (presetStatus) {
        next.set("status", presetStatus);
      }
      if (limit !== DEFAULT_PAGE_SIZE) {
        next.set("limit", String(limit));
      }
      router.replace(`/admin?${next.toString()}`, { scroll: false });
    },
    [router, limit]
  );

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlQuery) return;
    const timer = setTimeout(() => {
      updateUrlParams({ q: trimmed || null }, true);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, urlQuery, updateUrlParams]);

  const [homestays, setHomestays] = useState<HomestaySummary[]>([]);
  const [homestaysTotal, setHomestaysTotal] = useState(0);

  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [payoutsTotal, setPayoutsTotal] = useState(0);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);

  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [approvedHomestays, setApprovedHomestays] = useState<HomestaySummary[]>([]);

  const [pendingHomestaysCount, setPendingHomestaysCount] = useState(0);
  const [pendingPayoutsCount, setPendingPayoutsCount] = useState(0);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Action locks & inline confirmation states
  const [busyHomestayId, setBusyHomestayId] = useState<number | null>(null);
  const [confirmPayoutId, setConfirmPayoutId] = useState<number | null>(null);
  const [releasingPayoutId, setReleasingPayoutId] = useState<number | null>(null);
  const [lockingUserId, setLockingUserId] = useState<number | null>(null);
  const [submittingVoucher, setSubmittingVoucher] = useState(false);
  const [submittingBlog, setSubmittingBlog] = useState(false);

  const [voucherForm, setVoucherForm] = useState({
    code: "",
    discountType: "PERCENT" as DiscountType,
    discountValue: "10",
    minOrder: "500000",
    usageLimit: "100",
    validFrom: "2026-01-01",
    validTo: "2026-12-31",
  });

  const [blogForm, setBlogForm] = useState({
    title: "",
    metaDesc: "",
    content: "",
    recommendedHomestayIds: [] as number[],
  });
  const [homestayTagSearch, setHomestayTagSearch] = useState("");

  const isAdmin = user?.role === "ADMIN";

  const loadBadges = useCallback(async () => {
    if (!user || user.role !== "ADMIN") return;
    try {
      const [hPending, pPending] = await Promise.all([
        api.admin.homestays({ status: "PENDING", page: 0, size: 1 }),
        api.admin.payouts({ status: "PENDING", page: 0, size: 1 }),
      ]);
      setPendingHomestaysCount(hPending.totalElements);
      setPendingPayoutsCount(pPending.totalElements);
    } catch {
      // ignore badge count errors
    }
  }, [user]);

  const loadActiveTabData = useCallback(async () => {
    if (!user || user.role !== "ADMIN" || activeTab === "analytics") return;
    setLoading(true);
    try {
      const qParam = urlQuery.trim() || undefined;

      if (activeTab === "homestays") {
        const statusParam = (urlStatus || undefined) as ApprovalStatus | undefined;
        const zoneParam = (urlZone || undefined) as ZoneCode | undefined;
        const res = await api.admin.homestays({
          status: statusParam,
          zoneCode: zoneParam,
          q: qParam,
          page: apiPage,
          size: limit,
          limit,
        });
        setHomestays(res.content);
        setHomestaysTotal(res.totalElements);
      } else if (activeTab === "payouts") {
        const statusParam = (urlStatus || undefined) as PayoutStatus | undefined;
        const res = await api.admin.payouts({
          status: statusParam,
          q: qParam,
          page: apiPage,
          size: limit,
          limit,
        });
        setPayouts(res.content);
        setPayoutsTotal(res.totalElements);
      } else if (activeTab === "users") {
        const roleParam = (urlRole || undefined) as Role | undefined;
        const lockedParam =
          urlLock === "LOCKED" ? true : urlLock === "ACTIVE" ? false : undefined;
        const res = await api.admin.users({
          role: roleParam,
          locked: lockedParam,
          q: qParam,
          page: apiPage,
          size: limit,
          limit,
        });
        setUsers(res.content);
        setUsersTotal(res.totalElements);
      } else if (activeTab === "marketing") {
        const [vRes, hApproved] = await Promise.all([
          api.admin.vouchers(),
          api.admin.homestays({ status: "APPROVED", page: 0, size: 100 }),
        ]);
        setVouchers(vRes);
        setApprovedHomestays(hApproved.content);
      }
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Không tải được dữ liệu quản trị.",
      });
    } finally {
      setLoading(false);
    }
  }, [user, activeTab, urlQuery, urlStatus, urlZone, urlRole, urlLock, limit, apiPage]);

  useEffect(() => {
    if (!authLoading && isAdmin) {
      loadBadges();
    }
  }, [authLoading, isAdmin, loadBadges]);

  useEffect(() => {
    if (!authLoading && isAdmin) {
      loadActiveTabData();
    }
  }, [authLoading, isAdmin, loadActiveTabData]);

  const suggestedZoneCode = useMemo<ZoneCode | null>(() => {
    const text = `${blogForm.title} ${blogForm.metaDesc}`.toLowerCase();
    for (const z of ZONE_OPTIONS) {
      if (z.keywords.some((kw) => text.includes(kw))) {
        return z.code;
      }
    }
    return null;
  }, [blogForm.title, blogForm.metaDesc]);

  const filteredApprovedHomestays = useMemo(() => {
    const q = homestayTagSearch.trim().toLowerCase();
    const list = q
      ? approvedHomestays.filter(
          (h) =>
            h.name.toLowerCase().includes(q) ||
            h.zoneName.toLowerCase().includes(q)
        )
      : approvedHomestays;

    if (!suggestedZoneCode) return list;
    return [...list].sort((a, b) => {
      const aMatch = a.zoneCode === suggestedZoneCode ? 0 : 1;
      const bMatch = b.zoneCode === suggestedZoneCode ? 0 : 1;
      return aMatch - bMatch;
    });
  }, [approvedHomestays, homestayTagSearch, suggestedZoneCode]);

  const selectedHomestays = useMemo(
    () =>
      blogForm.recommendedHomestayIds
        .map((id) => approvedHomestays.find((h) => h.id === id))
        .filter((h): h is HomestaySummary => Boolean(h)),
    [blogForm.recommendedHomestayIds, approvedHomestays]
  );

  const toggleRecommendedHomestay = (id: number) => {
    setBlogForm((prev) => {
      const exists = prev.recommendedHomestayIds.includes(id);
      if (exists) {
        return {
          ...prev,
          recommendedHomestayIds: prev.recommendedHomestayIds.filter((item) => item !== id),
        };
      }
      if (prev.recommendedHomestayIds.length >= MAX_RECOMMENDED_HOMESTAYS) {
        return prev;
      }
      return {
        ...prev,
        recommendedHomestayIds: [...prev.recommendedHomestayIds, id],
      };
    });
  };

  const handleApproval = async (id: number, status: ApprovalStatus) => {
    if (busyHomestayId !== null) return;
    setFeedback(null);
    setBusyHomestayId(id);
    try {
      await api.admin.updateApproval(id, status);
      setFeedback({
        type: "ok",
        text: status === "APPROVED" ? "Đã duyệt Homestay lên trang khách." : "Đã từ chối hồ sơ Homestay.",
      });
      await Promise.all([loadActiveTabData(), loadBadges()]);
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Cập nhật trạng thái duyệt thất bại.",
      });
    } finally {
      setBusyHomestayId(null);
    }
  };

  const handleReleasePayout = async (id: number) => {
    if (releasingPayoutId !== null) return;
    setFeedback(null);
    setReleasingPayoutId(id);
    try {
      await api.admin.releasePayout(id);
      setConfirmPayoutId(null);
      setFeedback({ type: "ok", text: "Đã xác nhận giải ngân 85% doanh thu phòng cho Chủ nhà." });
      await Promise.all([loadActiveTabData(), loadBadges()]);
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Giải ngân thất bại.",
      });
    } finally {
      setReleasingPayoutId(null);
    }
  };

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingVoucher) return;
    setFeedback(null);
    setSubmittingVoucher(true);
    try {
      await api.admin.createVoucher({
        code: voucherForm.code.trim().toUpperCase(),
        discountType: voucherForm.discountType,
        discountValue: Number(voucherForm.discountValue),
        minOrder: Number(voucherForm.minOrder),
        usageLimit: Number(voucherForm.usageLimit),
        validFrom: `${voucherForm.validFrom}T00:00:00`,
        validTo: `${voucherForm.validTo}T23:59:59`,
      });
      setVoucherForm((prev) => ({ ...prev, code: "" }));
      setFeedback({ type: "ok", text: "Đã tạo mã Voucher mới." });
      await loadActiveTabData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Tạo Voucher thất bại.",
      });
    } finally {
      setSubmittingVoucher(false);
    }
  };

  const handleCreateBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingBlog) return;
    setFeedback(null);
    setSubmittingBlog(true);
    try {
      const taggedCount = blogForm.recommendedHomestayIds.length;
      await api.admin.createBlog({
        title: blogForm.title.trim(),
        metaDesc: blogForm.metaDesc.trim(),
        content: blogForm.content.trim(),
        recommendedHomestayIds:
          taggedCount > 0 ? blogForm.recommendedHomestayIds : undefined,
      });
      setBlogForm({ title: "", metaDesc: "", content: "", recommendedHomestayIds: [] });
      setHomestayTagSearch("");
      setFeedback({
        type: "ok",
        text:
          taggedCount > 0
            ? `Đã xuất bản bài cẩm nang mới kèm ${taggedCount} Homestay gợi ý.`
            : "Đã xuất bản bài cẩm nang mới.",
      });
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Đăng bài viết thất bại.",
      });
    } finally {
      setSubmittingBlog(false);
    }
  };

  const handleToggleLock = async (u: UserProfile) => {
    if (lockingUserId !== null) return;
    setFeedback(null);
    setLockingUserId(u.id);
    try {
      await api.admin.lockUser(u.id, !u.isLocked);
      setFeedback({
        type: "ok",
        text: !u.isLocked ? `Đã khóa tài khoản ${u.email}` : `Đã mở khóa tài khoản ${u.email}`,
      });
      await loadActiveTabData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Không thể đổi trạng thái khóa.",
      });
    } finally {
      setLockingUserId(null);
    }
  };

  const headerRight = isAdmin ? (
    <>
      {pendingHomestaysCount > 0 && (
        <button
          type="button"
          onClick={() => handleTabChange("homestays", "PENDING")}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition-colors cursor-pointer tabular-nums"
        >
          <Home className="w-3.5 h-3.5 text-amber-700" />
          {pendingHomestaysCount} Homestay chờ duyệt
        </button>
      )}
      {pendingPayoutsCount > 0 && (
        <button
          type="button"
          onClick={() => handleTabChange("payouts", "PENDING")}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold hover:bg-emerald-100 transition-colors cursor-pointer tabular-nums"
        >
          <Wallet className="w-3.5 h-3.5 text-emerald-700" />
          {pendingPayoutsCount} đơn chờ giải ngân
        </button>
      )}
    </>
  ) : null;

  return (
    <PortalShell
      title={TAB_TITLES[activeTab] || "Quản Trị Hệ Thống"}
      roleLabel="ADMIN"
      headerRight={headerRight}
      activeTab={activeTab}
      onTabChange={(next) => handleTabChange(next)}
      navItems={[
        { id: "analytics", label: "Thống kê & Hiệu suất", icon: BarChart3 },
        { id: "homestays", label: "Duyệt Homestay", icon: Home, badge: pendingHomestaysCount },
        { id: "payouts", label: "Giải ngân Chủ nhà", icon: Wallet, badge: pendingPayoutsCount },
        { id: "marketing", label: "Voucher & Cẩm nang", icon: Megaphone },
        { id: "users", label: "Tài khoản", icon: Users },
      ]}
    >
      {feedback && (
        <div
          className={`mb-5 p-4 rounded-xl text-xs font-medium border flex items-center justify-between gap-3 ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-60 hover:opacity-100 cursor-pointer"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {authLoading ? (
        <TableSkeleton rows={6} />
      ) : !isAdmin ? (
        <div className="bg-white rounded-2xl p-10 max-w-md mx-auto mt-8 text-center border border-black/10 space-y-4">
          <AlertCircle className="w-10 h-10 text-[#d4af37] mx-auto" />
          <h2 className="text-xl font-bold text-[#1c3d31]">
            Yêu cầu quyền Quản trị viên
          </h2>
          <p className="text-sm text-[#6b7280]">
            Vui lòng đăng nhập bằng tài khoản Quản trị viên để xem báo cáo và vận hành hệ thống.
          </p>
          <Link
            href="/login?redirect=/admin"
            className="ag-btn-gold px-6 py-2.5 text-sm inline-block"
          >
            Đăng nhập Quản trị
          </Link>
        </div>
      ) : activeTab === "analytics" ? (
        <AnalyticsSlot />
      ) : activeTab === "homestays" ? (
        <div className="space-y-4">
          {/* Segmented Status Tabs + Search + Zone Filter */}
          <div className="bg-white rounded-2xl p-4 border border-black/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#f4efeb]">
                {[
                  { key: "", label: "Tất cả" },
                  {
                    key: "PENDING",
                    label:
                      pendingHomestaysCount > 0
                        ? `Chờ duyệt (${pendingHomestaysCount})`
                        : "Chờ duyệt",
                  },
                  { key: "APPROVED", label: "Đã duyệt" },
                  { key: "REJECTED", label: "Từ chối" },
                ].map((st) => {
                  const active = urlStatus === st.key;
                  return (
                    <button
                      key={st.label}
                      type="button"
                      onClick={() => updateUrlParams({ status: st.key || null }, true)}
                      className={clsx(
                        "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums",
                        active
                          ? "bg-[#1c3d31] text-[#f0d870]"
                          : "text-[#374151] hover:text-[#1c3d31]"
                      )}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>

              {(urlQuery || urlStatus || urlZone) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    updateUrlParams({ q: null, status: null, zone: null }, true);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tìm theo tên Homestay, Chủ nhà hoặc khu vực..."
                  className="w-full rounded-xl border border-black/15 pl-9 pr-8 py-2 text-xs focus:outline-none focus:border-[#1c3d31]"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      updateUrlParams({ q: null }, true);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#1c3d31] cursor-pointer"
                    aria-label="Xóa từ khóa"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <select
                aria-label="Lọc phân khu"
                value={urlZone}
                onChange={(e) => updateUrlParams({ zone: e.target.value || null }, true)}
                className="rounded-xl border border-black/15 bg-white px-3.5 py-2 text-xs font-medium text-[#1c3d31]"
              >
                <option value="">Tất cả 4 phân khu</option>
                {ZONE_OPTIONS.map((z) => (
                  <option key={z.code} value={z.code}>
                    {z.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={5} />
          ) : homestays.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-black/10 space-y-2">
              <p className="text-sm font-semibold text-[#1c3d31]">
                Không có Homestay nào khớp với bộ lọc hiện tại
              </p>
              <p className="text-xs text-[#6b7280]">
                Thử chuyển sang trạng thái khác hoặc xóa từ khóa tìm kiếm.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-black/10 divide-y divide-black/5 overflow-hidden">
              {homestays.map((h) => {
                const isBusy = busyHomestayId === h.id;
                return (
                  <div
                    key={h.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#faf8f5] transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getHomestayImage(h.slug)}
                        alt={h.name}
                        loading="lazy"
                        onError={handleImageFallback}
                        className="w-16 h-16 rounded-xl object-cover shrink-0 border border-black/10"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-bold text-[#1c3d31] truncate">
                            {h.name}
                          </span>
                          <ApprovalStatusBadge status={h.approvalStatus} />
                          {h.approvalStatus === "APPROVED" && (
                            <Link
                              href={`/homestays/${h.slug}`}
                              target="_blank"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#1c3d31] hover:text-[#b88924]"
                            >
                              Xem trang <ExternalLink className="w-3 h-3" />
                            </Link>
                          )}
                        </div>
                        <div className="text-xs text-[#6b7280] flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                          <span className="inline-flex items-center gap-1 font-medium text-[#374151]">
                            <MapPin className="w-3.5 h-3.5 text-[#d4af37]" />
                            {h.zoneName}
                          </span>
                          <span>Chủ nhà: <strong className="text-[#1c3d31]">{h.hostName}</strong></span>
                          <span>{h.totalActiveRooms} phòng</span>
                          {h.minBasePrice != null && h.minBasePrice > 0 && (
                            <span>Từ <strong className="text-[#1c3d31]">{formatVnd(h.minBasePrice)}</strong>/đêm</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {h.approvalStatus !== "APPROVED" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApproval(h.id, "APPROVED")}
                          className="ag-btn-forest px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt
                        </button>
                      )}
                      {h.approvalStatus !== "REJECTED" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApproval(h.id, "REJECTED")}
                          className="px-4 py-2 rounded-full border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Từ chối
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <Pagination
            page={page}
            limit={limit}
            total={homestaysTotal}
            onPageChange={(nextPage) => updateUrlParams({ page: nextPage })}
            onLimitChange={(nextLimit) => updateUrlParams({ limit: nextLimit }, true)}
          />
        </div>
      ) : activeTab === "payouts" ? (
        <div className="space-y-4">
          {/* Segmented Status Tabs + Search */}
          <div className="bg-white rounded-2xl p-4 border border-black/10 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#f4efeb]">
              {[
                { key: "", label: "Tất cả" },
                {
                  key: "PENDING",
                  label:
                    pendingPayoutsCount > 0
                      ? `Chờ giải ngân (${pendingPayoutsCount})`
                      : "Chờ giải ngân",
                },
                { key: "PAID", label: "Đã giải ngân" },
              ].map((st) => {
                const active = urlStatus === st.key;
                return (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => updateUrlParams({ status: st.key || null }, true)}
                    className={clsx(
                      "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums",
                      active
                        ? "bg-[#1c3d31] text-[#f0d870]"
                        : "text-[#374151] hover:text-[#1c3d31]"
                    )}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px] max-w-md">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tìm mã đơn hoặc tên Chủ nhà..."
                  className="w-full rounded-xl border border-black/15 pl-9 pr-8 py-2 text-xs focus:outline-none focus:border-[#1c3d31]"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      updateUrlParams({ q: null }, true);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#1c3d31] cursor-pointer"
                    aria-label="Xóa từ khóa"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {(urlQuery || urlStatus) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    updateUrlParams({ q: null, status: null }, true);
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer shrink-0"
                >
                  Xóa lọc
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={6} />
          ) : (
            <div className="bg-white rounded-2xl border border-black/10 overflow-x-auto">
              <table className="w-full text-xs text-left tabular-nums">
                <thead className="bg-[#f4efeb] text-[#1c3d31] font-semibold">
                  <tr>
                    <th className="px-4 py-3">Mã đơn</th>
                    <th className="px-4 py-3">Chủ nhà</th>
                    <th className="px-4 py-3 text-right">Doanh thu phòng</th>
                    <th className="px-4 py-3 text-right">Phí nền tảng (15%)</th>
                    <th className="px-4 py-3 text-right">Trả Chủ nhà (85%)</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {payouts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-[#6b7280]">
                        Không có chứng từ giải ngân nào khớp bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    payouts.map((p) => {
                      const platformFee =
                        Number(p.platformCommission ?? 0) ||
                        Math.max(0, Number(p.baseRoomAmount || 0) - Number(p.hostAmount || 0));
                      const isConfirming = confirmPayoutId === p.id;
                      const isReleasing = releasingPayoutId === p.id;

                      return (
                        <tr key={p.id} className="hover:bg-[#faf8f5] transition-colors">
                          <td className="px-4 py-3 font-mono font-bold text-[#1c3d31]">
                            {p.bookingCode}
                          </td>
                          <td className="px-4 py-3 font-medium text-[#1c3d31]">{p.hostName}</td>
                          <td className="px-4 py-3 text-right text-[#374151]">
                            {formatVnd(p.baseRoomAmount)}
                          </td>
                          <td className="px-4 py-3 text-right text-[#6b7280]">
                            {formatVnd(platformFee)}
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-emerald-800">
                            {formatVnd(p.hostAmount)}
                          </td>
                          <td className="px-4 py-3">
                            <PayoutStatusBadge status={p.status} />
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {p.status === "PENDING" ? (
                              isConfirming ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isReleasing}
                                    onClick={() => handleReleasePayout(p.id)}
                                    className="px-3 py-1.5 rounded-full bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
                                  >
                                    {isReleasing ? "Đang chi..." : "Xác nhận chi"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isReleasing}
                                    onClick={() => setConfirmPayoutId(null)}
                                    className="px-2.5 py-1.5 rounded-full border border-black/15 text-[#374151] hover:bg-[#f4efeb] cursor-pointer"
                                  >
                                    Hủy
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmPayoutId(p.id)}
                                  className="ag-btn-gold px-3.5 py-1.5 text-xs cursor-pointer"
                                >
                                  Giải ngân
                                </button>
                              )
                            ) : (
                              <span className="text-[#6b7280]">Hoàn tất</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            page={page}
            limit={limit}
            total={payoutsTotal}
            onPageChange={(nextPage) => updateUrlParams({ page: nextPage })}
            onLimitChange={(nextLimit) => updateUrlParams({ limit: nextLimit }, true)}
          />
        </div>
      ) : activeTab === "marketing" ? (
        loading ? (
          <TableSkeleton rows={5} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Voucher CRUD */}
            <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-black/10 space-y-4">
              <h2 className="text-base font-bold text-[#1c3d31]">Quản lý Mã ưu đãi</h2>
              <form onSubmit={handleCreateVoucher} className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#374151] mb-1">Mã Voucher</label>
                  <input
                    required
                    placeholder="VD: THATSON15"
                    value={voucherForm.code}
                    onChange={(e) => setVoucherForm({ ...voucherForm, code: e.target.value })}
                    className="w-full rounded-xl border border-black/15 px-3 py-2 uppercase font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#374151] mb-1">Loại giảm</label>
                  <select
                    value={voucherForm.discountType}
                    onChange={(e) =>
                      setVoucherForm({ ...voucherForm, discountType: e.target.value as DiscountType })
                    }
                    className="w-full rounded-xl border border-black/15 px-3 py-2 bg-white"
                  >
                    <option value="PERCENT">Phần trăm (%)</option>
                    <option value="FIXED">Số tiền (VNĐ)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#374151] mb-1">Mức giảm</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={voucherForm.discountValue}
                    onChange={(e) => setVoucherForm({ ...voucherForm, discountValue: e.target.value })}
                    className="w-full rounded-xl border border-black/15 px-3 py-2 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#374151] mb-1">Đơn tối thiểu (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={voucherForm.minOrder}
                    onChange={(e) => setVoucherForm({ ...voucherForm, minOrder: e.target.value })}
                    className="w-full rounded-xl border border-black/15 px-3 py-2 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#374151] mb-1">Hiệu lực từ</label>
                  <input
                    type="date"
                    required
                    value={voucherForm.validFrom}
                    onChange={(e) => setVoucherForm({ ...voucherForm, validFrom: e.target.value })}
                    className="w-full rounded-xl border border-black/15 px-3 py-2 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#374151] mb-1">Đến hết ngày</label>
                  <input
                    type="date"
                    required
                    value={voucherForm.validTo}
                    onChange={(e) => setVoucherForm({ ...voucherForm, validTo: e.target.value })}
                    className="w-full rounded-xl border border-black/15 px-3 py-2 tabular-nums"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold text-[#374151] mb-1">Giới hạn lượt dùng</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={voucherForm.usageLimit}
                    onChange={(e) => setVoucherForm({ ...voucherForm, usageLimit: e.target.value })}
                    className="w-full rounded-xl border border-black/15 px-3 py-2 tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingVoucher}
                  className="col-span-2 ag-btn-gold py-2.5 text-xs cursor-pointer disabled:opacity-60"
                >
                  {submittingVoucher ? "Đang tạo..." : "+ Tạo Mã Ưu Đãi"}
                </button>
              </form>

              <div className="space-y-2 pt-2 border-t border-black/5">
                {vouchers.length === 0 ? (
                  <p className="text-xs text-[#6b7280] text-center py-4">
                    Chưa có mã ưu đãi nào đang mở.
                  </p>
                ) : (
                  vouchers.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#faf8f5] border border-black/5 text-xs tabular-nums"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <strong className="font-mono text-sm text-[#1c3d31]">{v.code}</strong>
                          <span className="font-semibold text-amber-800">
                            Giảm{" "}
                            {v.discountType === "PERCENT"
                              ? `${v.discountValue}%`
                              : formatVnd(v.discountValue)}
                          </span>
                        </div>
                        <div className="text-[#6b7280] mt-0.5">
                          Đơn từ {formatVnd(v.minOrder)} · Đã dùng {v.usedCount}/{v.usageLimit}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`Xóa mã ưu đãi ${v.code}?`)) return;
                          setFeedback(null);
                          try {
                            await api.admin.deleteVoucher(v.id);
                            setFeedback({ type: "ok", text: `Đã xóa mã ưu đãi ${v.code}.` });
                            await loadActiveTabData();
                          } catch (err: unknown) {
                            setFeedback({
                              type: "err",
                              text:
                                err instanceof ApiError
                                  ? err.message
                                  : "Không thể xóa mã ưu đãi này.",
                            });
                          }
                        }}
                        aria-label={`Xóa ${v.code}`}
                        className="p-2 text-rose-700 hover:bg-rose-100 rounded-lg transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Blog Publisher + Recommended Homestays Multi-select (Issue #28) */}
            <form
              onSubmit={handleCreateBlog}
              className="lg:col-span-7 bg-white rounded-2xl p-6 border border-black/10 space-y-4"
            >
              <h2 className="text-base font-bold text-[#1c3d31]">
                Đăng Bài Cẩm Nang Du Lịch
              </h2>

              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1">
                  Tiêu đề bài viết
                </label>
                <input
                  required
                  placeholder="VD: Kinh nghiệm đi Rừng Tràm Trà Sư mùa nước nổi..."
                  value={blogForm.title}
                  onChange={(e) => setBlogForm({ ...blogForm, title: e.target.value })}
                  className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1c3d31]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label className="font-semibold text-[#374151]">Mô tả tóm tắt</label>
                  <span className="text-[#6b7280] tabular-nums">
                    {blogForm.metaDesc.length}/300
                  </span>
                </div>
                <input
                  required
                  maxLength={300}
                  placeholder="Tóm tắt ngắn gọn nội dung chính của bài cẩm nang..."
                  value={blogForm.metaDesc}
                  onChange={(e) => setBlogForm({ ...blogForm, metaDesc: e.target.value })}
                  className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#1c3d31]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1">
                  Nội dung chi tiết
                </label>
                <textarea
                  required
                  rows={6}
                  placeholder="Chia sẻ lịch trình, ẩm thực và kinh nghiệm khám phá An Giang..."
                  value={blogForm.content}
                  onChange={(e) => setBlogForm({ ...blogForm, content: e.target.value })}
                  className="w-full rounded-xl border border-black/15 p-3.5 text-sm focus:outline-none focus:border-[#1c3d31]"
                />
              </div>

              {/* Multi-select Homestay gợi ý */}
              <div className="rounded-xl border border-black/10 bg-[#faf8f5] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1c3d31] flex items-center gap-1.5">
                    <Home className="w-3.5 h-3.5 text-[#d4af37]" />
                    Gắn thẻ Homestay gợi ý trong bài viết
                  </span>
                  <span className="text-xs font-semibold text-[#6b7280] tabular-nums">
                    Đã chọn {blogForm.recommendedHomestayIds.length}/{MAX_RECOMMENDED_HOMESTAYS}
                  </span>
                </div>

                {suggestedZoneCode && (
                  <p className="text-xs text-[#1c3d31] bg-[#d4af37]/15 border border-[#d4af37]/30 rounded-lg px-3 py-1.5 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#b58f1a] shrink-0" />
                    Tự động xếp ưu tiên Homestay thuộc khu vực{" "}
                    <strong>
                      {ZONE_OPTIONS.find((z) => z.code === suggestedZoneCode)?.label}
                    </strong>
                  </p>
                )}

                {selectedHomestays.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedHomestays.map((hs) => (
                      <span
                        key={hs.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1c3d31] text-[#f0d870] text-xs font-medium"
                      >
                        <span className="truncate max-w-[190px]">{hs.name}</span>
                        <button
                          type="button"
                          onClick={() => toggleRecommendedHomestay(hs.id)}
                          aria-label={`Bỏ chọn ${hs.name}`}
                          className="hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={homestayTagSearch}
                    onChange={(e) => setHomestayTagSearch(e.target.value)}
                    placeholder="Tìm Homestay đã duyệt theo tên hoặc phân khu..."
                    className="w-full rounded-lg border border-black/15 bg-white pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#1c3d31]"
                  />
                </div>

                <div className="max-h-48 overflow-y-auto divide-y divide-black/5 rounded-lg border border-black/10 bg-white">
                  {filteredApprovedHomestays.length === 0 ? (
                    <div className="p-4 text-center text-xs text-[#6b7280]">
                      Không tìm thấy Homestay đã duyệt nào phù hợp.
                    </div>
                  ) : (
                    filteredApprovedHomestays.map((hs) => {
                      const selected = blogForm.recommendedHomestayIds.includes(hs.id);
                      const disabled =
                        !selected &&
                        blogForm.recommendedHomestayIds.length >= MAX_RECOMMENDED_HOMESTAYS;
                      const isZoneSuggested =
                        suggestedZoneCode != null && hs.zoneCode === suggestedZoneCode;

                      return (
                        <button
                          key={hs.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => toggleRecommendedHomestay(hs.id)}
                          className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                            selected ? "bg-[#1c3d31]/5" : "hover:bg-[#f4efeb]/70"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1c3d31] truncate flex items-center gap-1.5">
                              <span className="truncate">{hs.name}</span>
                              {isZoneSuggested && (
                                <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#d4af37]/20 text-[#8a6a0a] text-xs font-bold">
                                  Cùng khu vực
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#6b7280] flex items-center gap-2 mt-0.5 tabular-nums">
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin className="w-3 h-3 text-[#d4af37]" />
                                {hs.zoneName}
                              </span>
                              {hs.minBasePrice != null && hs.minBasePrice > 0 && (
                                <span>· Từ {formatVnd(hs.minBasePrice)}/đêm</span>
                              )}
                            </div>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                              selected
                                ? "bg-[#1c3d31] border-[#1c3d31] text-[#f0d870]"
                                : "border-black/20 bg-white"
                            }`}
                          >
                            {selected && <Check className="w-3.5 h-3.5" />}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingBlog}
                className="w-full ag-btn-forest py-2.5 text-xs cursor-pointer disabled:opacity-60"
              >
                {submittingBlog ? "Đang xuất bản..." : "Xuất bản bài viết"}
              </button>
            </form>
          </div>
        )
      ) : (
        /* Tab Users */
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-4 border border-black/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#f4efeb]">
                {[
                  { key: "", label: "Tất cả vai trò" },
                  { key: "CUSTOMER", label: "Khách hàng" },
                  { key: "HOST", label: "Chủ nhà" },
                  { key: "ADMIN", label: "Quản trị viên" },
                ].map((r) => {
                  const active = urlRole === r.key;
                  return (
                    <button
                      key={r.label}
                      type="button"
                      onClick={() => updateUrlParams({ role: r.key || null }, true)}
                      className={clsx(
                        "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                        active
                          ? "bg-[#1c3d31] text-[#f0d870]"
                          : "text-[#374151] hover:text-[#1c3d31]"
                      )}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>

              {(urlQuery || urlRole || urlLock) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    updateUrlParams({ q: null, role: null, lock: null }, true);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tìm theo họ tên, email hoặc số điện thoại..."
                  className="w-full rounded-xl border border-black/15 pl-9 pr-8 py-2 text-xs focus:outline-none focus:border-[#1c3d31]"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      updateUrlParams({ q: null }, true);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#1c3d31] cursor-pointer"
                    aria-label="Xóa từ khóa"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <select
                aria-label="Lọc trạng thái tài khoản"
                value={urlLock}
                onChange={(e) => updateUrlParams({ lock: e.target.value || null }, true)}
                className="rounded-xl border border-black/15 bg-white px-3.5 py-2 text-xs font-medium text-[#1c3d31]"
              >
                <option value="">Mọi trạng thái</option>
                <option value="ACTIVE">Đang hoạt động</option>
                <option value="LOCKED">Đang khóa</option>
              </select>
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={6} />
          ) : (
            <div className="bg-white rounded-2xl border border-black/10 overflow-x-auto">
              <table className="w-full text-xs text-left tabular-nums">
                <thead className="bg-[#f4efeb] text-[#1c3d31] font-semibold">
                  <tr>
                    <th className="px-4 py-3">Tài khoản</th>
                    <th className="px-4 py-3">Liên hệ</th>
                    <th className="px-4 py-3">Vai trò</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-[#6b7280]">
                        Không tìm thấy tài khoản nào khớp bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => {
                      const isLocking = lockingUserId === u.id;
                      return (
                        <tr key={u.id} className="hover:bg-[#faf8f5] transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className="w-8 h-8 rounded-lg bg-[#1c3d31]/10 text-[#1c3d31] font-bold text-xs flex items-center justify-center shrink-0">
                                {u.fullName.slice(0, 1).toUpperCase()}
                              </span>
                              <span className="font-semibold text-[#1c3d31]">{u.fullName}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-[#1c3d31]">{u.email}</div>
                            {u.phone && <div className="text-[#6b7280]">{u.phone}</div>}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={clsx(
                                "px-2.5 py-0.5 rounded-full font-semibold",
                                u.role === "ADMIN"
                                  ? "bg-[#1c3d31] text-[#f0d870]"
                                  : u.role === "HOST"
                                  ? "bg-amber-100 text-amber-900"
                                  : "bg-stone-100 text-stone-700"
                              )}
                            >
                              {ROLE_LABELS[u.role] || u.role}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {u.isLocked ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-semibold">
                                Đang khóa
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                                Hoạt động
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {u.role !== "ADMIN" && (
                              <button
                                type="button"
                                disabled={isLocking}
                                onClick={() => handleToggleLock(u)}
                                className="px-3 py-1.5 rounded-full border border-black/15 text-xs font-semibold hover:bg-[#f4efeb] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                {u.isLocked ? (
                                  <>
                                    <Unlock className="w-3.5 h-3.5 text-emerald-700" /> Mở khóa
                                  </>
                                ) : (
                                  <>
                                    <Lock className="w-3.5 h-3.5 text-rose-700" /> Khóa
                                  </>
                                )}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            page={page}
            limit={limit}
            total={usersTotal}
            onPageChange={(nextPage) => updateUrlParams({ page: nextPage })}
            onLimitChange={(nextLimit) => updateUrlParams({ limit: nextLimit }, true)}
          />
        </div>
      )}
    </PortalShell>
  );
}

export default function AdminPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4efeb] p-8">
          <div className="max-w-6xl mx-auto">
            <TableSkeleton rows={6} />
          </div>
        </div>
      }
    >
      <AdminPortalContent />
    </Suspense>
  );
}
