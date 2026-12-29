"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import {
  BarChart3,
  Check,
  CheckCircle2,
  ExternalLink,
  Home,
  Lock,
  MapPin,
  Megaphone,
  Search,
  Trash2,
  Unlock,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { PortalShell } from "@/components/portal/PortalShell";

const AnalyticsSlot = dynamic(
  () => import("@/components/analytics/AnalyticsSlot").then((m) => m.AnalyticsSlot),
  {
    ssr: false,
    loading: () => (
      <div className="bg-white rounded-2xl p-10 border border-black/10 text-center text-sm text-[#6b7280]">
        Đang tải bảng điều khiển thống kê...
      </div>
    ),
  },
);
import {
  DataTable,
  FeedbackBanner,
  Field,
  GuardCard,
  INPUT_CLS,
  PAYOUT_TYPE_LABELS,
  safeImageUrl,
  SearchBox,
  SegTabs,
  TableSkeleton,
  useAction,
  type Column,
} from "@/components/portal/PortalKit";
import { Pagination } from "@/components/ui/Pagination";
import { ApprovalStatusBadge, PayoutStatusBadge } from "@/components/ui/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatDateTimeVi, formatVnd } from "@/lib/format";
import { getHomestayImage, handleImageFallback } from "@/lib/media";
import { DEFAULT_PAGE_SIZE, parsePaginationParams } from "@/lib/pagination";
import type {
  ApprovalStatus,
  DiscountType,
  HomestaySummary,
  PageResponse,
  Payout,
  PayoutStatus,
  Role,
  UserProfile,
  Voucher,
  ZoneCode,
} from "@/types/api";

const MAX_TAGS = 5;
const TABS = [
  { id: "analytics", title: "Thống kê & Hiệu suất", nav: "Thống kê & Hiệu suất", icon: BarChart3 },
  { id: "homestays", title: "Duyệt Homestay", nav: "Duyệt Homestay", icon: Home },
  { id: "payouts", title: "Giải ngân Chủ nhà", nav: "Giải ngân Chủ nhà", icon: Wallet },
  { id: "marketing", title: "Voucher & Cẩm nang", nav: "Voucher & Cẩm nang", icon: Megaphone },
  { id: "users", title: "Quản lý Tài khoản", nav: "Tài khoản", icon: Users },
];
const ROLE_LABELS: Record<Role, string> = {
  CUSTOMER: "Khách hàng",
  HOST: "Chủ nhà",
  ADMIN: "Quản trị viên",
};
const ROLE_CLS: Record<Role, string> = {
  ADMIN: "bg-[#1c3d31] text-[#f0d870]",
  HOST: "bg-amber-100 text-amber-900",
  CUSTOMER: "bg-stone-100 text-stone-700",
};
const ZONE_OPTIONS: { code: ZoneCode; label: string; keywords: string[] }[] = [
  {
    code: "CHAU_DOC",
    label: "Châu Đốc",
    keywords: ["châu đốc", "chau doc", "miếu bà", "vía bà", "núi sam"],
  },
  {
    code: "TINH_BIEN",
    label: "Tịnh Biên",
    keywords: ["tịnh biên", "tinh bien", "trà sư", "tra su", "núi cấm", "nui cam"],
  },
  {
    code: "TRI_TON",
    label: "Tri Tôn",
    keywords: ["tri tôn", "tri ton", "tà pạ", "ta pa", "thốt nốt", "ô thum"],
  },
  {
    code: "LONG_XUYEN",
    label: "Long Xuyên",
    keywords: ["long xuyên", "long xuyen", "chợ nổi", "cù lao ông hổ"],
  },
];
const VOUCHER_FIELDS: {
  k: string;
  label: string;
  type?: string;
  min?: number;
  ph?: string;
  cls?: string;
  wide?: boolean;
}[] = [
  { k: "code", label: "Mã Voucher", ph: "VD: THATSON15", cls: "uppercase font-mono" },
  { k: "discountType", label: "Loại giảm" },
  { k: "discountValue", label: "Mức giảm", type: "number", min: 1 },
  { k: "minOrder", label: "Đơn tối thiểu (VNĐ)", type: "number", min: 0 },
  { k: "validFrom", label: "Hiệu lực từ", type: "date" },
  { k: "validTo", label: "Đến hết ngày", type: "date" },
  { k: "usageLimit", label: "Giới hạn lượt dùng", type: "number", min: 1, wide: true },
];
const BTN_OUTLINE =
  "px-3 py-1.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50";
const CARD = "bg-white rounded-2xl p-6 border border-black/10 space-y-4";
const SELECT_CLS =
  "rounded-xl border border-black/15 bg-white px-3.5 py-2 text-xs font-medium text-[#1c3d31]";

function FilterBar({
  tabs,
  value,
  onTab,
  search,
  onSearch,
  placeholder,
  extra,
  onClear,
}: {
  tabs: { key: string; label: string }[];
  value: string;
  onTab: (k: string) => void;
  search: string;
  onSearch: (v: string) => void;
  placeholder: string;
  extra?: React.ReactNode;
  onClear?: () => void;
}) {
  return (
    <div className="bg-white rounded-2xl p-4 border border-black/10 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegTabs options={tabs} value={value} onChange={onTab} />
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
          >
            Xóa bộ lọc
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={onSearch} placeholder={placeholder} />
        {extra}
      </div>
    </div>
  );
}

function AdminPortalContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const sp = useSearchParams();
  const { feedback, setFeedback, run } = useAction();

  const rawTab = sp.get("tab") || "analytics";
  const activeTab = TABS.some((t) => t.id === rawTab) ? rawTab : "analytics";
  const { page, limit, apiPage } = parsePaginationParams(sp, DEFAULT_PAGE_SIZE);
  const urlQuery = sp.get("q") || "",
    urlStatus = sp.get("status") || "",
    urlZone = sp.get("zone") || "";
  const urlRole = sp.get("role") || "",
    urlLock = sp.get("lock") || "";
  const isAdmin = user?.role === "ADMIN";

  const [searchInput, setSearchInput] = useState(urlQuery);
  useEffect(() => setSearchInput(urlQuery), [urlQuery]);

  const setUrl = useCallback(
    (updates: Record<string, string | number | null | undefined>, resetPage = false) => {
      const next = new URLSearchParams(sp.toString());
      if (resetPage) next.set("page", "1");
      for (const [k, v] of Object.entries(updates)) {
        if (v == null || v === "") next.delete(k);
        else next.set(k, String(v));
      }
      const qs = next.toString();
      router.replace(qs ? `/admin?${qs}` : "/admin", { scroll: false });
    },
    [router, sp],
  );

  const switchTab = useCallback(
    (tab: string, presetStatus?: string) => {
      const next = new URLSearchParams({ tab });
      if (presetStatus) next.set("status", presetStatus);
      if (limit !== DEFAULT_PAGE_SIZE) next.set("limit", String(limit));
      router.replace(`/admin?${next.toString()}`, { scroll: false });
    },
    [router, limit],
  );

  useEffect(() => {
    const q = searchInput.trim();
    if (q === urlQuery) return;
    const t = setTimeout(() => setUrl({ q: q || null }, true), 300);
    return () => clearTimeout(t);
  }, [searchInput, urlQuery, setUrl]);

  const [paged, setPaged] = useState<{
    homestays?: PageResponse<HomestaySummary>;
    payouts?: PageResponse<Payout>;
    users?: PageResponse<UserProfile>;
  }>({});
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [approved, setApproved] = useState<HomestaySummary[]>([]);
  const [pending, setPending] = useState({ homestays: 0, payouts: 0 });
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmPayoutId, setConfirmPayoutId] = useState<number | null>(null);
  const [voucherForm, setVoucherForm] = useState<Record<string, string>>({
    code: "",
    discountType: "PERCENT",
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
    ids: [] as number[],
  });
  const [tagSearch, setTagSearch] = useState("");

  const loadBadges = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [h, p] = await Promise.all([
        api.admin.homestays({ status: "PENDING", page: 0, size: 1 }),
        api.admin.payouts({ status: "PENDING", page: 0, size: 1 }),
      ]);
      setPending({ homestays: h.totalElements, payouts: p.totalElements });
    } catch {
      /* bỏ qua */
    }
  }, [isAdmin]);

  const loadTab = useCallback(async () => {
    if (!isAdmin || activeTab === "analytics") return;
    setLoading(true);
    const q = urlQuery.trim() || undefined,
      p = { page: apiPage, size: limit, limit };
    try {
      if (activeTab === "homestays") {
        const homestays = await api.admin.homestays({
          status: (urlStatus || undefined) as ApprovalStatus,
          zoneCode: (urlZone || undefined) as ZoneCode,
          q,
          ...p,
        });
        setPaged((x) => ({ ...x, homestays }));
      } else if (activeTab === "payouts") {
        const payouts = await api.admin.payouts({
          status: (urlStatus || undefined) as PayoutStatus,
          q,
          ...p,
        });
        setPaged((x) => ({ ...x, payouts }));
      } else if (activeTab === "users") {
        const users = await api.admin.users({
          role: (urlRole || undefined) as Role,
          locked: urlLock === "LOCKED" ? true : urlLock === "ACTIVE" ? false : undefined,
          q,
          ...p,
        });
        setPaged((x) => ({ ...x, users }));
      } else {
        const [v, h] = await Promise.all([
          api.admin.vouchers(),
          api.admin.homestays({ status: "APPROVED", page: 0, size: 100 }),
        ]);
        setVouchers(v);
        setApproved(h.content);
      }
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Không tải được dữ liệu quản trị.",
        auth: err instanceof ApiError && err.status === 401,
      });
    } finally {
      setLoading(false);
    }
  }, [
    isAdmin,
    activeTab,
    urlQuery,
    urlStatus,
    urlZone,
    urlRole,
    urlLock,
    limit,
    apiPage,
    setFeedback,
  ]);

  useEffect(() => {
    if (!authLoading) loadBadges();
  }, [authLoading, loadBadges]);
  useEffect(() => {
    if (!authLoading) loadTab();
  }, [authLoading, loadTab]);

  const act = async <T,>(key: string, fn: () => Promise<T>, ok: string, fail: string) => {
    if (busy) return false;
    setBusy(key);
    const r = await run(fn, ok, fail);
    if (r.ok) await Promise.all([loadTab(), loadBadges()]);
    setBusy(null);
    return r.ok;
  };

  const suggestedZone = useMemo(() => {
    const text = `${blogForm.title} ${blogForm.metaDesc}`.toLowerCase();
    return ZONE_OPTIONS.find((z) => z.keywords.some((kw) => text.includes(kw))) ?? null;
  }, [blogForm.title, blogForm.metaDesc]);
  const tagChoices = useMemo(() => {
    const q = tagSearch.trim().toLowerCase();
    const list = q
      ? approved.filter(
          (h) => h.name.toLowerCase().includes(q) || h.zoneName.toLowerCase().includes(q),
        )
      : approved;
    return suggestedZone
      ? [...list].sort(
          (a, b) =>
            Number(a.zoneCode !== suggestedZone.code) - Number(b.zoneCode !== suggestedZone.code),
        )
      : list;
  }, [approved, tagSearch, suggestedZone]);
  const toggleTag = (id: number) =>
    setBlogForm((p) =>
      p.ids.includes(id)
        ? { ...p, ids: p.ids.filter((x) => x !== id) }
        : p.ids.length >= MAX_TAGS
          ? p
          : { ...p, ids: [...p.ids, id] },
    );

  const submitVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    const f = voucherForm;
    if (
      await act(
        "voucher",
        () =>
          api.admin.createVoucher({
            code: f.code.trim().toUpperCase(),
            discountType: f.discountType as DiscountType,
            discountValue: Number(f.discountValue),
            minOrder: Number(f.minOrder),
            usageLimit: Number(f.usageLimit),
            validFrom: `${f.validFrom}T00:00:00`,
            validTo: `${f.validTo}T23:59:59`,
          }),
        "Đã tạo mã Voucher mới.",
        "Tạo Voucher thất bại.",
      )
    )
      setVoucherForm((p) => ({ ...p, code: "" }));
  };
  const submitBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = blogForm.ids.length;
    if (
      await act(
        "blog",
        () =>
          api.admin.createBlog({
            title: blogForm.title.trim(),
            metaDesc: blogForm.metaDesc.trim(),
            content: blogForm.content.trim(),
            recommendedHomestayIds: n > 0 ? blogForm.ids : undefined,
          }),
        n > 0
          ? `Đã xuất bản bài cẩm nang mới kèm ${n} Homestay gợi ý.`
          : "Đã xuất bản bài cẩm nang mới.",
        "Đăng bài viết thất bại.",
      )
    ) {
      setBlogForm({ title: "", metaDesc: "", content: "", ids: [] });
      setTagSearch("");
    }
  };
  const clear =
    (...keys: string[]) =>
    () => {
      setSearchInput("");
      setUrl({ q: null, ...Object.fromEntries(keys.map((k) => [k, null])) }, true);
    };
  const pager = (total: number) => (
    <Pagination
      page={page}
      limit={limit}
      total={total}
      onPageChange={(p) => setUrl({ page: p })}
      onLimitChange={(l) => setUrl({ limit: l }, true)}
    />
  );

  const payoutColumns: Column<Payout>[] = [
    {
      head: "Mã đơn",
      cell: (p) => <span className="font-mono font-bold text-[#1c3d31]">{p.bookingCode}</span>,
    },
    {
      head: "Chủ nhà",
      cell: (p) => <span className="font-medium text-[#1c3d31]">{p.hostName}</span>,
    },
    { head: "Loại đối soát", cell: (p) => PAYOUT_TYPE_LABELS[p.payoutType] || p.payoutType },
    {
      head: "Doanh thu phòng",
      right: true,
      cell: (p) => <span className="text-[#374151]">{formatVnd(p.baseRoomAmount)}</span>,
    },
    {
      head: "Phí nền tảng (15%)",
      right: true,
      cell: (p) => (
        <span className="text-[#6b7280]">
          {formatVnd(
            Number(p.platformCommission ?? 0) ||
              Math.max(0, Number(p.baseRoomAmount || 0) - Number(p.hostAmount || 0)),
          )}
        </span>
      ),
    },
    {
      head: "Trả Chủ nhà (85%)",
      right: true,
      cell: (p) => <span className="font-bold text-emerald-800">{formatVnd(p.hostAmount)}</span>,
    },
    { head: "Trạng thái", cell: (p) => <PayoutStatusBadge status={p.status} /> },
    {
      head: "Ngày giải ngân",
      cell: (p) => (
        <span className="whitespace-nowrap text-[#374151]">
          {p.releasedAt ? formatDateTimeVi(p.releasedAt) : "—"}
        </span>
      ),
    },
    {
      head: "Thao tác",
      right: true,
      cell: (p) => {
        if (p.status !== "PENDING") return <span className="text-[#6b7280]">Hoàn tất</span>;
        if (confirmPayoutId !== p.id)
          return (
            <button
              type="button"
              onClick={() => setConfirmPayoutId(p.id)}
              className="ag-btn-gold px-3.5 py-1.5 text-xs cursor-pointer"
            >
              Giải ngân
            </button>
          );
        const releasing = busy === `pay-${p.id}`;
        return (
          <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <button
              type="button"
              disabled={releasing}
              onClick={async () => {
                if (
                  await act(
                    `pay-${p.id}`,
                    () => api.admin.releasePayout(p.id),
                    "Đã xác nhận giải ngân 85% doanh thu phòng cho Chủ nhà.",
                    "Giải ngân thất bại.",
                  )
                )
                  setConfirmPayoutId(null);
              }}
              className="px-3 py-1.5 rounded-full bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
            >
              {releasing ? "Đang chi..." : "Xác nhận chi"}
            </button>
            <button
              type="button"
              disabled={releasing}
              onClick={() => setConfirmPayoutId(null)}
              className="px-2.5 py-1.5 rounded-full border border-black/15 text-[#374151] hover:bg-[#f4efeb] cursor-pointer"
            >
              Hủy
            </button>
          </div>
        );
      },
    },
  ];

  const userColumns: Column<UserProfile>[] = [
    {
      head: "Tài khoản",
      cell: (u) => (
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-[#1c3d31]/10 text-[#1c3d31] font-bold text-xs flex items-center justify-center shrink-0">
            {u.fullName.slice(0, 1).toUpperCase()}
          </span>
          <span className="font-semibold text-[#1c3d31]">{u.fullName}</span>
        </div>
      ),
    },
    {
      head: "Liên hệ",
      cell: (u) => (
        <>
          <div className="text-[#1c3d31]">{u.email}</div>
          {u.phone && <div className="text-[#6b7280]">{u.phone}</div>}
        </>
      ),
    },
    {
      head: "Vai trò",
      cell: (u) => (
        <span className={clsx("px-2.5 py-0.5 rounded-full font-semibold", ROLE_CLS[u.role])}>
          {ROLE_LABELS[u.role] || u.role}
        </span>
      ),
    },
    {
      head: "Trạng thái",
      cell: (u) => (
        <span
          className={clsx(
            "px-2.5 py-0.5 rounded-full font-semibold",
            u.isLocked ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800",
          )}
        >
          {u.isLocked ? "Đang khóa" : "Hoạt động"}
        </span>
      ),
    },
    {
      head: "Thao tác",
      right: true,
      cell: (u) =>
        u.role !== "ADMIN" && (
          <button
            type="button"
            disabled={busy === `usr-${u.id}`}
            onClick={() =>
              act(
                `usr-${u.id}`,
                () => api.admin.lockUser(u.id, !u.isLocked),
                u.isLocked ? `Đã mở khóa tài khoản ${u.email}` : `Đã khóa tài khoản ${u.email}`,
                "Không thể đổi trạng thái khóa.",
              )
            }
            className={`${BTN_OUTLINE} border-black/15 hover:bg-[#f4efeb]`}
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
        ),
    },
  ];

  const renderBody = () => {
    if (authLoading) return <TableSkeleton rows={6} />;
    if (!isAdmin)
      return (
        <GuardCard
          title="Yêu cầu quyền Quản trị viên"
          text="Vui lòng đăng nhập bằng tài khoản Quản trị viên."
          links={[{ href: "/login?redirect=/admin", label: "Đăng nhập Quản trị", primary: true }]}
        />
      );
    if (activeTab === "analytics") return <AnalyticsSlot />;
    if (activeTab === "homestays") {
      const rows = paged.homestays?.content ?? [];
      return (
        <div className="space-y-4">
          <FilterBar
            tabs={[
              { key: "", label: "Tất cả" },
              {
                key: "PENDING",
                label: pending.homestays > 0 ? `Chờ duyệt (${pending.homestays})` : "Chờ duyệt",
              },
              { key: "APPROVED", label: "Đã duyệt" },
              { key: "REJECTED", label: "Từ chối" },
            ]}
            value={urlStatus}
            onTab={(k) => setUrl({ status: k || null }, true)}
            search={searchInput}
            onSearch={setSearchInput}
            placeholder="Tìm theo tên Homestay, Chủ nhà hoặc khu vực..."
            onClear={urlQuery || urlStatus || urlZone ? clear("status", "zone") : undefined}
            extra={
              <select
                aria-label="Lọc phân khu"
                value={urlZone}
                onChange={(e) => setUrl({ zone: e.target.value || null }, true)}
                className={SELECT_CLS}
              >
                <option value="">Tất cả 4 phân khu</option>
                {ZONE_OPTIONS.map((z) => (
                  <option key={z.code} value={z.code}>
                    {z.label}
                  </option>
                ))}
              </select>
            }
          />
          {loading ? (
            <TableSkeleton rows={5} />
          ) : rows.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-black/10">
              <p className="text-sm font-semibold text-[#1c3d31]">
                Không có Homestay nào khớp bộ lọc
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-black/10 divide-y divide-black/5 overflow-hidden">
              {rows.map((h) => (
                <div
                  key={h.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#faf8f5] transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    {safeImageUrl(h.thumbnailUrl) || getHomestayImage(h) ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={safeImageUrl(h.thumbnailUrl) || getHomestayImage(h)}
                        alt={h.name}
                        loading="lazy"
                        onError={handleImageFallback}
                        className="w-16 h-16 rounded-xl object-cover shrink-0 border border-black/10"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl shrink-0 border border-dashed border-black/15 bg-stone-100 flex items-center justify-center text-[10px] text-[#6b7280] text-center px-1">
                        Chưa có ảnh
                      </div>
                    )}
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
                            rel="noopener noreferrer"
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
                        <span>
                          Chủ nhà: <strong className="text-[#1c3d31]">{h.hostName}</strong>
                        </span>
                        <span>{h.totalActiveRooms} phòng</span>
                        {h.minBasePrice != null && h.minBasePrice > 0 && (
                          <span>
                            Từ{" "}
                            <strong className="text-[#1c3d31]">{formatVnd(h.minBasePrice)}</strong>
                            /đêm
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {h.approvalStatus !== "APPROVED" && (
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() =>
                          act(
                            `hs-${h.id}`,
                            () => api.admin.updateApproval(h.id, "APPROVED"),
                            "Đã duyệt Homestay lên trang khách.",
                            "Cập nhật trạng thái duyệt thất bại.",
                          )
                        }
                        className="ag-btn-forest px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt
                      </button>
                    )}
                    {h.approvalStatus !== "REJECTED" && (
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() =>
                          act(
                            `hs-${h.id}`,
                            () => api.admin.updateApproval(h.id, "REJECTED"),
                            "Đã từ chối hồ sơ Homestay.",
                            "Cập nhật trạng thái duyệt thất bại.",
                          )
                        }
                        className={`${BTN_OUTLINE} px-4 py-2 border-rose-200 text-rose-700 hover:bg-rose-50`}
                      >
                        <XCircle className="w-3.5 h-3.5" /> Từ chối
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {pager(paged.homestays?.totalElements ?? 0)}
        </div>
      );
    }
    if (activeTab === "payouts") {
      return (
        <div className="space-y-4">
          <FilterBar
            tabs={[
              { key: "", label: "Tất cả" },
              {
                key: "PENDING",
                label: pending.payouts > 0 ? `Chờ giải ngân (${pending.payouts})` : "Chờ giải ngân",
              },
              { key: "PAID", label: "Đã giải ngân" },
            ]}
            value={urlStatus}
            onTab={(k) => setUrl({ status: k || null }, true)}
            search={searchInput}
            onSearch={setSearchInput}
            placeholder="Tìm mã đơn hoặc tên Chủ nhà..."
            onClear={urlQuery || urlStatus ? clear("status") : undefined}
          />
          {loading ? (
            <TableSkeleton rows={6} />
          ) : (
            <DataTable
              columns={payoutColumns}
              rows={paged.payouts?.content ?? []}
              empty="Không có chứng từ giải ngân nào khớp bộ lọc hiện tại."
            />
          )}
          {pager(paged.payouts?.totalElements ?? 0)}
        </div>
      );
    }
    if (activeTab === "users") {
      return (
        <div className="space-y-4">
          <FilterBar
            tabs={[
              { key: "", label: "Tất cả vai trò" },
              { key: "CUSTOMER", label: "Khách hàng" },
              { key: "HOST", label: "Chủ nhà" },
              { key: "ADMIN", label: "Quản trị viên" },
            ]}
            value={urlRole}
            onTab={(k) => setUrl({ role: k || null }, true)}
            search={searchInput}
            onSearch={setSearchInput}
            placeholder="Tìm theo họ tên, email hoặc số điện thoại..."
            onClear={urlQuery || urlRole || urlLock ? clear("role", "lock") : undefined}
            extra={
              <select
                aria-label="Lọc trạng thái tài khoản"
                value={urlLock}
                onChange={(e) => setUrl({ lock: e.target.value || null }, true)}
                className={SELECT_CLS}
              >
                <option value="">Mọi trạng thái</option>
                <option value="ACTIVE">Đang hoạt động</option>
                <option value="LOCKED">Đang khóa</option>
              </select>
            }
          />
          {loading ? (
            <TableSkeleton rows={6} />
          ) : (
            <DataTable
              columns={userColumns}
              rows={paged.users?.content ?? []}
              empty="Không tìm thấy tài khoản nào khớp bộ lọc hiện tại."
            />
          )}
          {pager(paged.users?.totalElements ?? 0)}
        </div>
      );
    }
    if (loading) return <TableSkeleton rows={5} />;
    const selected = blogForm.ids
      .map((id) => approved.find((h) => h.id === id))
      .filter((h): h is HomestaySummary => !!h);
    const blogInput =
      "w-full rounded-xl border border-black/15 px-3.5 py-2.5 focus:outline-none focus:border-[#1c3d31]";
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={`lg:col-span-5 ${CARD}`}>
          <h2 className="text-base font-bold text-[#1c3d31]">Quản lý Mã ưu đãi</h2>
          <form onSubmit={submitVoucher} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {VOUCHER_FIELDS.map((f) => (
              <Field key={f.k} label={f.label} className={f.wide ? "sm:col-span-2" : undefined}>
                {f.k === "discountType" ? (
                  <select
                    value={voucherForm.discountType}
                    onChange={(e) =>
                      setVoucherForm({ ...voucherForm, discountType: e.target.value })
                    }
                    className={`${INPUT_CLS} bg-white`}
                  >
                    <option value="PERCENT">Phần trăm (%)</option>
                    <option value="FIXED">Số tiền (VNĐ)</option>
                  </select>
                ) : (
                  <input
                    required
                    type={f.type}
                    min={f.min}
                    placeholder={f.ph}
                    value={voucherForm[f.k]}
                    onChange={(e) => setVoucherForm({ ...voucherForm, [f.k]: e.target.value })}
                    className={`${INPUT_CLS} ${f.cls ?? "tabular-nums"}`}
                  />
                )}
              </Field>
            ))}
            <button
              type="submit"
              disabled={busy === "voucher"}
              className="sm:col-span-2 ag-btn-gold py-2.5 text-xs cursor-pointer disabled:opacity-60"
            >
              {busy === "voucher" ? "Đang tạo..." : "+ Tạo Mã Ưu Đãi"}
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
                    aria-label={`Xóa ${v.code}`}
                    disabled={!!busy}
                    onClick={() =>
                      window.confirm(`Xóa mã ưu đãi ${v.code}?`) &&
                      act(
                        `v-${v.id}`,
                        () => api.admin.deleteVoucher(v.id),
                        `Đã xóa mã ưu đãi ${v.code}.`,
                        "Không thể xóa mã ưu đãi này.",
                      )
                    }
                    className="p-2 text-rose-700 hover:bg-rose-100 rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <form onSubmit={submitBlog} className={`lg:col-span-7 ${CARD}`}>
          <h2 className="text-base font-bold text-[#1c3d31]">Đăng Bài Cẩm Nang Du Lịch</h2>
          <Field label="Tiêu đề bài viết" className="text-xs">
            <input
              required
              placeholder="VD: Kinh nghiệm đi Rừng Tràm Trà Sư mùa nước nổi..."
              value={blogForm.title}
              onChange={(e) => setBlogForm({ ...blogForm, title: e.target.value })}
              className={`${blogInput} text-sm`}
            />
          </Field>
          <Field label={`Mô tả tóm tắt (${blogForm.metaDesc.length}/300)`} className="text-xs">
            <input
              required
              maxLength={300}
              placeholder="Tóm tắt ngắn gọn nội dung chính của bài cẩm nang..."
              value={blogForm.metaDesc}
              onChange={(e) => setBlogForm({ ...blogForm, metaDesc: e.target.value })}
              className={`${blogInput} text-xs`}
            />
          </Field>
          <Field label="Nội dung chi tiết" className="text-xs">
            <textarea
              required
              rows={6}
              placeholder="Chia sẻ lịch trình, ẩm thực và kinh nghiệm khám phá An Giang..."
              value={blogForm.content}
              onChange={(e) => setBlogForm({ ...blogForm, content: e.target.value })}
              className="w-full rounded-xl border border-black/15 p-3.5 text-sm focus:outline-none focus:border-[#1c3d31]"
            />
          </Field>
          <div className="rounded-xl border border-black/10 bg-[#faf8f5] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1c3d31] flex items-center gap-1.5">
                <Home className="w-3.5 h-3.5 text-[#d4af37]" /> Gắn thẻ Homestay gợi ý trong bài
                viết
              </span>
              <span className="text-xs font-semibold text-[#6b7280] tabular-nums">
                Đã chọn {blogForm.ids.length}/{MAX_TAGS}
              </span>
            </div>
            {selected.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selected.map((hs) => (
                  <span
                    key={hs.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1c3d31] text-[#f0d870] text-xs font-medium"
                  >
                    <span className="truncate max-w-[190px]">{hs.name}</span>
                    <button
                      type="button"
                      onClick={() => toggleTag(hs.id)}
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
                value={tagSearch}
                onChange={(e) => setTagSearch(e.target.value)}
                placeholder="Tìm Homestay đã duyệt theo tên hoặc phân khu..."
                className="w-full rounded-lg border border-black/15 bg-white pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#1c3d31]"
              />
            </div>
            <div className="max-h-48 overflow-y-auto divide-y divide-black/5 rounded-lg border border-black/10 bg-white">
              {tagChoices.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#6b7280]">
                  Không tìm thấy Homestay đã duyệt nào phù hợp.
                </div>
              ) : (
                tagChoices.map((hs) => {
                  const on = blogForm.ids.includes(hs.id);
                  return (
                    <button
                      key={hs.id}
                      type="button"
                      onClick={() => toggleTag(hs.id)}
                      disabled={!on && blogForm.ids.length >= MAX_TAGS}
                      className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${on ? "bg-[#1c3d31]/5" : "hover:bg-[#f4efeb]/70"}`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#1c3d31] truncate flex items-center gap-1.5">
                          <span className="truncate">{hs.name}</span>
                          {hs.zoneCode === suggestedZone?.code && (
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
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${on ? "bg-[#1c3d31] border-[#1c3d31] text-[#f0d870]" : "border-black/20 bg-white"}`}
                      >
                        {on && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
          <button
            type="submit"
            disabled={busy === "blog"}
            className="w-full ag-btn-forest py-2.5 text-xs cursor-pointer disabled:opacity-60"
          >
            {busy === "blog" ? "Đang xuất bản..." : "Xuất bản bài viết"}
          </button>
        </form>
      </div>
    );
  };

  return (
    <PortalShell
      title={TABS.find((t) => t.id === activeTab)?.title || "Quản Trị Hệ Thống"}
      roleLabel="ADMIN"
      headerRight={
        isAdmin && (
          <>
            {pending.homestays > 0 && (
              <button
                type="button"
                onClick={() => switchTab("homestays", "PENDING")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer tabular-nums bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100"
              >
                <Home className="w-3.5 h-3.5" /> {pending.homestays} Homestay chờ duyệt
              </button>
            )}
            {pending.payouts > 0 && (
              <button
                type="button"
                onClick={() => switchTab("payouts", "PENDING")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer tabular-nums bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100"
              >
                <Wallet className="w-3.5 h-3.5" /> {pending.payouts} đơn chờ giải ngân
              </button>
            )}
          </>
        )
      }
      activeTab={activeTab}
      onTabChange={(tab) => switchTab(tab)}
      navItems={TABS.map((t) => ({
        id: t.id,
        label: t.nav,
        icon: t.icon,
        badge:
          t.id === "homestays"
            ? pending.homestays
            : t.id === "payouts"
              ? pending.payouts
              : undefined,
      }))}
    >
      <FeedbackBanner
        feedback={feedback}
        onClose={() => setFeedback(null)}
        loginHref="/login?redirect=/admin"
      />
      {renderBody()}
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
