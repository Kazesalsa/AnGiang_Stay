"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  Check,
  CheckCircle2,
  Home,
  Loader2,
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
import { DEFAULT_PAGE_SIZE, paginateList, parsePaginationParams } from "@/lib/pagination";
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

const ZONE_OPTIONS: { code: ZoneCode; label: string; keywords: string[] }[] = [
  { code: "CHAU_DOC", label: "Châu Đốc", keywords: ["châu đốc", "chau doc", "miếu bà", "vía bà", "núi sam"] },
  { code: "TINH_BIEN", label: "Tịnh Biên", keywords: ["tịnh biên", "tinh bien", "trà sư", "tra su", "núi cấm", "nui cam"] },
  { code: "TRI_TON", label: "Tri Tôn", keywords: ["tri tôn", "tri ton", "tà pạ", "ta pa", "thốt nốt", "ô thum"] },
  { code: "LONG_XUYEN", label: "Long Xuyên", keywords: ["long xuyên", "long xuyen", "chợ nổi", "cù lao ông hổ"] },
];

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

  // Sync local search input when URL changes (e.g. tab switch or browser back)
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
    (nextTab: string) => {
      const next = new URLSearchParams();
      next.set("tab", nextTab);
      if (limit !== DEFAULT_PAGE_SIZE) {
        next.set("limit", String(limit));
      }
      router.replace(`/admin?${next.toString()}`, { scroll: false });
    },
    [router, limit]
  );

  // Debounce search input -> URL `q` (resets page to 1)
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlQuery) return;
    const timer = setTimeout(() => {
      updateUrlParams({ q: trimmed || null }, true);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, urlQuery, updateUrlParams]);

  // Paginated tab states
  const [homestays, setHomestays] = useState<HomestaySummary[]>([]);
  const [homestaysTotal, setHomestaysTotal] = useState(0);

  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [payoutsTotal, setPayoutsTotal] = useState(0);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);

  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [approvedHomestays, setApprovedHomestays] = useState<HomestaySummary[]>([]);

  // Sidebar badge counts
  const [pendingHomestaysCount, setPendingHomestaysCount] = useState(0);
  const [pendingPayoutsCount, setPendingPayoutsCount] = useState(0);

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
      const keyword = urlQuery.trim().toLowerCase();

      if (activeTab === "homestays") {
        const statusParam = (urlStatus || undefined) as ApprovalStatus | undefined;
        const zoneParam = (urlZone || undefined) as ZoneCode | undefined;

        if (keyword) {
          const res = await api.admin.homestays({
            status: statusParam,
            zoneCode: zoneParam,
            page: 0,
            size: 100,
          });
          const filtered = res.content.filter(
            (h) =>
              h.name.toLowerCase().includes(keyword) ||
              h.hostName.toLowerCase().includes(keyword) ||
              h.zoneName.toLowerCase().includes(keyword)
          );
          const paged = paginateList(filtered, page, limit);
          setHomestays(paged.data);
          setHomestaysTotal(paged.total);
        } else {
          const res = await api.admin.homestays({
            status: statusParam,
            zoneCode: zoneParam,
            page: apiPage,
            size: limit,
          });
          setHomestays(res.content);
          setHomestaysTotal(res.totalElements);
        }
      } else if (activeTab === "payouts") {
        const statusParam = (urlStatus || undefined) as PayoutStatus | undefined;

        if (keyword) {
          const res = await api.admin.payouts({
            status: statusParam,
            page: 0,
            size: 100,
          });
          const filtered = res.content.filter(
            (p) =>
              p.bookingCode.toLowerCase().includes(keyword) ||
              p.hostName.toLowerCase().includes(keyword)
          );
          const paged = paginateList(filtered, page, limit);
          setPayouts(paged.data);
          setPayoutsTotal(paged.total);
        } else {
          const res = await api.admin.payouts({
            status: statusParam,
            page: apiPage,
            size: limit,
          });
          setPayouts(res.content);
          setPayoutsTotal(res.totalElements);
        }
      } else if (activeTab === "users") {
        const roleParam = (urlRole || undefined) as Role | undefined;
        const hasClientFilter = Boolean(keyword || urlLock);

        if (hasClientFilter) {
          const res = await api.admin.users({
            role: roleParam,
            page: 0,
            size: 100,
          });
          const filtered = res.content.filter((u) => {
            if (urlLock === "LOCKED" && !u.isLocked) return false;
            if (urlLock === "ACTIVE" && u.isLocked) return false;
            if (!keyword) return true;
            return (
              u.fullName.toLowerCase().includes(keyword) ||
              u.email.toLowerCase().includes(keyword) ||
              (u.phone || "").toLowerCase().includes(keyword)
            );
          });
          const paged = paginateList(filtered, page, limit);
          setUsers(paged.data);
          setUsersTotal(paged.total);
        } else {
          const res = await api.admin.users({
            role: roleParam,
            page: apiPage,
            size: limit,
          });
          setUsers(res.content);
          setUsersTotal(res.totalElements);
        }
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
  }, [user, activeTab, urlQuery, urlStatus, urlZone, urlRole, urlLock, page, limit, apiPage]);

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

  // Suggest zone based on blog title/content keywords (Issue #28 bonus)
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
    // Put homestays matching the blog's detected zone first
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
    setFeedback(null);
    try {
      await api.admin.updateApproval(id, status);
      setFeedback({ type: "ok", text: `Đã cập nhật trạng thái duyệt thành ${status}.` });
      await Promise.all([loadActiveTabData(), loadBadges()]);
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
      await Promise.all([loadActiveTabData(), loadBadges()]);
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
      await loadActiveTabData();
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
        recommendedHomestayIds:
          blogForm.recommendedHomestayIds.length > 0
            ? blogForm.recommendedHomestayIds
            : undefined,
      });
      setBlogForm({ title: "", metaDesc: "", content: "", recommendedHomestayIds: [] });
      setHomestayTagSearch("");
      setFeedback({
        type: "ok",
        text:
          blogForm.recommendedHomestayIds.length > 0
            ? `Đã đăng bài viết cẩm nang SEO mới kèm ${blogForm.recommendedHomestayIds.length} Homestay gợi ý.`
            : "Đã đăng bài viết cẩm nang SEO mới.",
      });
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
      await loadActiveTabData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Không thể đổi trạng thái khóa.",
      });
    }
  };

  return (
    <PortalShell
      title="Admin Portal & BI Dashboard"
      subtitle="Quản trị hệ sinh thái AnGiangStay, duyệt Homestay, giải ngân Escrow 85/15, Marketing SEO & Analytics BI"
      roleLabel="ADMIN & BI"
      activeTab={activeTab}
      onTabChange={handleTabChange}
      navItems={[
        { id: "analytics", label: "Dashboard BI & Tracking", icon: BarChart3 },
        { id: "homestays", label: "Duyệt Homestay", icon: Home, badge: pendingHomestaysCount },
        { id: "payouts", label: "Giải ngân Escrow", icon: Wallet, badge: pendingPayoutsCount },
        { id: "marketing", label: "Voucher & Blog SEO", icon: Megaphone },
        { id: "users", label: "Tài khoản & Bảo mật", icon: Users },
      ]}
    >
      {feedback && (
        <div
          className={`mb-5 p-4 rounded-2xl text-xs font-medium border flex items-center justify-between gap-3 ${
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
      ) : activeTab === "homestays" ? (
        <div className="space-y-4">
          {/* Toolbar: Search + Status + Zone */}
          <div className="bg-white rounded-2xl p-4 border border-black/5 shadow-sm flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm theo tên Homestay, chủ nhà hoặc khu vực..."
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
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              aria-label="Lọc trạng thái duyệt"
              value={urlStatus}
              onChange={(e) => updateUrlParams({ status: e.target.value || null }, true)}
              className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-medium text-[#1c3d31]"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="PENDING">Chờ duyệt (PENDING)</option>
              <option value="APPROVED">Đã duyệt (APPROVED)</option>
              <option value="REJECTED">Từ chối (REJECTED)</option>
            </select>

            <select
              aria-label="Lọc phân khu"
              value={urlZone}
              onChange={(e) => updateUrlParams({ zone: e.target.value || null }, true)}
              className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-medium text-[#1c3d31]"
            >
              <option value="">Tất cả phân khu</option>
              {ZONE_OPTIONS.map((z) => (
                <option key={z.code} value={z.code}>
                  {z.label}
                </option>
              ))}
            </select>

            {(urlQuery || urlStatus || urlZone) && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  updateUrlParams({ q: null, status: null, zone: null }, true);
                }}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                Xóa lọc
              </button>
            )}
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl p-12 flex flex-col items-center gap-2">
              <Loader2 className="w-7 h-7 animate-spin text-[#1c3d31]" />
              <span className="text-xs text-[#6b7280]">Đang tải danh sách Homestay...</span>
            </div>
          ) : homestays.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center text-xs text-[#6b7280] border border-black/5">
              Không tìm thấy Homestay nào phù hợp bộ lọc.
            </div>
          ) : (
            <div className="space-y-3">
              {homestays.map((h) => (
                <div
                  key={h.id}
                  className="bg-white rounded-2xl p-5 border border-black/5 shadow-sm flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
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
          {/* Toolbar: Search + Payout Status */}
          <div className="bg-white rounded-2xl p-4 border border-black/5 shadow-sm flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm theo mã đơn (bookingCode) hoặc tên Host..."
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
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              aria-label="Lọc trạng thái giải ngân"
              value={urlStatus}
              onChange={(e) => updateUrlParams({ status: e.target.value || null }, true)}
              className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-medium text-[#1c3d31]"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="PENDING">Chờ giải ngân (PENDING)</option>
              <option value="PAID">Đã giải ngân (PAID)</option>
            </select>

            {(urlQuery || urlStatus) && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  updateUrlParams({ q: null, status: null }, true);
                }}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                Xóa lọc
              </button>
            )}
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl p-12 flex flex-col items-center gap-2">
              <Loader2 className="w-7 h-7 animate-spin text-[#1c3d31]" />
              <span className="text-xs text-[#6b7280]">Đang tải danh sách giải ngân...</span>
            </div>
          ) : (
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
                  {payouts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#6b7280]">
                        Không có đơn giải ngân nào phù hợp bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    payouts.map((p) => (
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
                    ))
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
          <div className="bg-white rounded-2xl p-12 flex flex-col items-center gap-2">
            <Loader2 className="w-7 h-7 animate-spin text-[#1c3d31]" />
            <span className="text-xs text-[#6b7280]">Đang tải dữ liệu Marketing...</span>
          </div>
        ) : (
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
                        await loadActiveTabData();
                      }}
                      className="p-1.5 text-rose-700 hover:bg-rose-100 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Blog SEO Create + Recommended Homestays Multi-select (Issue #28) */}
            <form
              onSubmit={handleCreateBlog}
              className="lg:col-span-6 bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-3.5 h-fit"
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

              <div className="space-y-1">
                <input
                  required
                  maxLength={300}
                  placeholder="Meta Description (tối đa 300 ký tự)..."
                  value={blogForm.metaDesc}
                  onChange={(e) => setBlogForm({ ...blogForm, metaDesc: e.target.value })}
                  className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-xs"
                />
                <div className="text-[11px] text-right text-[#6b7280]">
                  {blogForm.metaDesc.length}/300 ký tự
                </div>
              </div>

              <textarea
                required
                rows={5}
                placeholder="Nội dung cẩm nang du lịch An Giang..."
                value={blogForm.content}
                onChange={(e) => setBlogForm({ ...blogForm, content: e.target.value })}
                className="w-full rounded-xl border border-black/15 p-3.5 text-sm"
              />

              {/* Multi-select Homestay gợi ý */}
              <div className="rounded-xl border border-black/10 bg-[#f4efeb]/50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#1c3d31] flex items-center gap-1.5">
                    <Home className="w-3.5 h-3.5 text-[#d4af37]" />
                    Homestay gợi ý (gắn thẻ phòng — không bắt buộc)
                  </label>
                  <span className="text-[11px] font-medium text-[#6b7280]">
                    {blogForm.recommendedHomestayIds.length}/{MAX_RECOMMENDED_HOMESTAYS}
                  </span>
                </div>

                {suggestedZoneCode && (
                  <p className="text-[11px] text-[#1c3d31] bg-[#d4af37]/15 border border-[#d4af37]/30 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#b58f1a] shrink-0" />
                    Gợi ý ưu tiên Homestay khu vực{" "}
                    <strong>
                      {ZONE_OPTIONS.find((z) => z.code === suggestedZoneCode)?.label}
                    </strong>{" "}
                    khớp với bài viết.
                  </p>
                )}

                {/* Selected Homestay Tags */}
                {selectedHomestays.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedHomestays.map((hs) => (
                      <span
                        key={hs.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1c3d31] text-[#f0d870] text-[11px] font-medium"
                      >
                        <span className="truncate max-w-[180px]">{hs.name}</span>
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

                {/* Search approved homestays */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={homestayTagSearch}
                    onChange={(e) => setHomestayTagSearch(e.target.value)}
                    placeholder="Tìm Homestay đã duyệt theo tên hoặc khu vực..."
                    className="w-full rounded-lg border border-black/15 bg-white pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#1c3d31]"
                  />
                </div>

                {/* Approved homestays checklist */}
                <div className="max-h-44 overflow-y-auto divide-y divide-black/5 rounded-lg border border-black/10 bg-white">
                  {filteredApprovedHomestays.length === 0 ? (
                    <div className="p-3 text-center text-[11px] text-[#6b7280]">
                      Không tìm thấy Homestay đã duyệt nào.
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
                          className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                            selected ? "bg-[#1c3d31]/5" : "hover:bg-[#f4efeb]/70"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1c3d31] truncate flex items-center gap-1.5">
                              <span className="truncate">{hs.name}</span>
                              {isZoneSuggested && (
                                <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#d4af37]/20 text-[#8a6a0a] text-[10px] font-bold">
                                  Cùng khu vực
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#6b7280] flex items-center gap-2 mt-0.5">
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin className="w-3 h-3 text-[#d4af37]" />
                                {hs.zoneName}
                              </span>
                              {hs.minBasePrice != null && hs.minBasePrice > 0 && (
                                <span>• Từ {formatVnd(hs.minBasePrice)}/đêm</span>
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

              <button type="submit" className="w-full ag-btn-forest py-2.5 text-xs cursor-pointer">
                Xuất bản bài viết SEO
              </button>
            </form>
          </div>
        )
      ) : (
        /* Tab Users */
        <div className="space-y-4">
          {/* Toolbar: Search + Role + Lock Status */}
          <div className="bg-white rounded-2xl p-4 border border-black/5 shadow-sm flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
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
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              aria-label="Lọc vai trò"
              value={urlRole}
              onChange={(e) => updateUrlParams({ role: e.target.value || null }, true)}
              className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-medium text-[#1c3d31]"
            >
              <option value="">Tất cả vai trò</option>
              <option value="CUSTOMER">Khách hàng (CUSTOMER)</option>
              <option value="HOST">Chủ nhà (HOST)</option>
              <option value="ADMIN">Quản trị viên (ADMIN)</option>
            </select>

            <select
              aria-label="Lọc trạng thái khóa"
              value={urlLock}
              onChange={(e) => updateUrlParams({ lock: e.target.value || null }, true)}
              className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-medium text-[#1c3d31]"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="LOCKED">Đang khóa</option>
            </select>

            {(urlQuery || urlRole || urlLock) && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  updateUrlParams({ q: null, role: null, lock: null }, true);
                }}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                Xóa lọc
              </button>
            )}
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl p-12 flex flex-col items-center gap-2">
              <Loader2 className="w-7 h-7 animate-spin text-[#1c3d31]" />
              <span className="text-xs text-[#6b7280]">Đang tải danh sách tài khoản...</span>
            </div>
          ) : (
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
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[#6b7280]">
                        Không có tài khoản nào phù hợp bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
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
                    ))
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
        <div className="min-h-screen bg-[#f4efeb] flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#1c3d31]" />
        </div>
      }
    >
      <AdminPortalContent />
    </Suspense>
  );
}
