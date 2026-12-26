"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  BedDouble,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  FileText,
  Home,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Send,
  Unlock,
  Users,
  Wallet,
  ZoomIn,
} from "lucide-react";
import { EContractModal } from "@/components/booking/EContractModal";
import { RoomCalendar } from "@/components/homestay/RoomCalendar";
import { HomestayForm } from "@/components/portal/HostHomestayForm";
import { HostRoomPanel } from "@/components/portal/HostRoomPanel";
import {
  chipBtnClass,
  DataTable,
  FeedbackBanner,
  Field,
  GuardCard,
  PAYOUT_TYPE_LABELS,
  SearchBox,
  SegTabs,
  useAction,
  type Column,
} from "@/components/portal/PortalKit";
import { PortalShell } from "@/components/portal/PortalShell";
import { DateFieldVi } from "@/components/ui/DateFieldVi";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import { Pagination } from "@/components/ui/Pagination";
import {
  ApprovalStatusBadge,
  BookingStatusBadge,
  PayoutStatusBadge,
} from "@/components/ui/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { addDays, formatDateTimeVi, formatDateVi, formatVnd, toIsoDate } from "@/lib/format";
import { getHomestayGallery, getHomestayImage, handleImageFallback } from "@/lib/media";
import type {
  Booking,
  BookingStatus,
  HomestayDetail,
  HomestayInput,
  HomestaySummary,
  PageResponse,
  Payout,
  PayoutSummary,
  Zone,
} from "@/types/api";

const BOOKING_PAGE_SIZE = 10,
  PAYOUT_PAGE_SIZE = 15;
const BOOKING_TABS = [
  { key: "CONFIRMED", label: "Chờ check-in" },
  { key: "COMPLETED", label: "Hoàn thành" },
  { key: "CANCELLED", label: "Đã hủy" },
  { key: "", label: "Tất cả" },
];
const FALLBACK_ZONES: Zone[] = [
  { id: 1, code: "CHAU_DOC", name: "Châu Đốc — Núi Sam", centerLat: 10.682, centerLng: 105.086 },
  {
    id: 2,
    code: "TINH_BIEN",
    name: "Tịnh Biên — Rừng Tràm Trà Sư",
    centerLat: 10.576,
    centerLng: 105.048,
  },
  { id: 3, code: "TRI_TON", name: "Tri Tôn — Hồ Tà Pạ", centerLat: 10.422, centerLng: 104.996 },
  {
    id: 4,
    code: "LONG_XUYEN",
    name: "Long Xuyên — Cù Lao Ông Hổ",
    centerLat: 10.386,
    centerLng: 105.435,
  },
];
const LOCK_REASON_PRESETS = [
  "Khách vãng lai",
  "Bảo trì phòng",
  "Gia đình sử dụng",
  "Nghỉ lễ",
] as const;

const CARD = "bg-white rounded-2xl border border-black/5 shadow-sm";
const BTN_LIGHT =
  "px-3 py-1.5 rounded-full bg-[#f4efeb] text-xs font-semibold text-[#1c3d31] hover:bg-[#1c3d31] hover:text-white transition-colors cursor-pointer";
const LOCK_INPUT = "w-full rounded-xl border border-black/15 px-3 py-2 bg-white";

function getLockDatePresets(): { label: string; startDate: string; endDate: string }[] {
  const now = new Date();
  const today = toIsoDate(now);
  const tomorrow = addDays(today, 1);
  const day = now.getDay(); // 0=CN, 6=T7
  const weekendStart = day === 0 ? today : addDays(today, 6 - day);
  const weekendEnd = day === 0 ? today : addDays(weekendStart, 1);
  return [
    { label: "Hôm nay", startDate: today, endDate: today },
    { label: "Ngày mai", startDate: tomorrow, endDate: tomorrow },
    { label: "Cuối tuần này", startDate: weekendStart, endDate: weekendEnd },
    { label: "3 ngày tới", startDate: today, endDate: addDays(today, 2) },
  ];
}

export default function HostPortalPage() {
  const { user, loading: authLoading } = useAuth();
  const isHost = user?.role === "HOST";
  const { feedback, setFeedback, run } = useAction();

  const [tab, setTab] = useState("bookings");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [contract, setContract] = useState<Booking | null>(null);
  const [lightbox, setLightbox] = useState<{
    images: string[];
    index: number;
    title: string;
  } | null>(null);
  const [zones, setZones] = useState<Zone[]>(FALLBACK_ZONES);
  const [homestays, setHomestays] = useState<HomestaySummary[]>([]);
  const [detail, setDetail] = useState<HomestayDetail | null>(null);
  const [editing, setEditing] = useState<HomestaySummary | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const selectedId = useRef<number | null>(null);
  const roomRef = useRef<HTMLDivElement | null>(null);
  const [lock, setLock] = useState({
    roomId: "",
    startDate: toIsoDate(new Date()),
    endDate: toIsoDate(new Date()),
    reason: "Khách vãng lai",
  });
  const [pickingLockEnd, setPickingLockEnd] = useState(false);
  const [selectedLockedDate, setSelectedLockedDate] = useState<string | null>(null);
  const [calendarRefreshKey, setCalendarRefreshKey] = useState(0);

  const [bStatus, setBStatus] = useState("CONFIRMED");
  const [bSearch, setBSearch] = useState("");
  const [bQuery, setBQuery] = useState("");
  const [bPage, setBPage] = useState(1);
  const [bVer, setBVer] = useState(0);
  const [bookings, setBookings] = useState<PageResponse<Booking> | null>(null);
  const [bLoading, setBLoading] = useState(true);
  const [pendingCheckins, setPendingCheckins] = useState(0);
  const [pPage, setPPage] = useState(1);
  const [pVer, setPVer] = useState(0);
  const [payouts, setPayouts] = useState<PageResponse<Payout> | null>(null);
  const [summary, setSummary] = useState<PayoutSummary | null>(null);

  const fail = useCallback(
    (err: unknown, fallback: string) =>
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : fallback,
        auth: err instanceof ApiError && err.status === 401,
      }),
    [setFeedback],
  );

  /** Tải Homestay + chi tiết đang chọn (deps rỗng → không gọi trùng API). */
  const refreshHomestays = useCallback(async (focusId?: number) => {
    const list = await api.host.homestays();
    setHomestays(list);
    const id =
      [focusId, selectedId.current, list[0]?.id].find(
        (x) => x != null && list.some((h) => h.id === x),
      ) ?? null;
    selectedId.current = id;
    setDetail(id ? await api.host.homestayDetail(id) : null);
    return list;
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!isHost) {
      setLoading(false);
      return;
    }
    let active = true;
    Promise.all([refreshHomestays(), api.public.zones().catch(() => FALLBACK_ZONES)])
      .then(([list, zs]) => {
        if (!active) return;
        if (zs.length) setZones(zs);
        if (list.length === 0) setTab("homestays");
      })
      .catch((err) => active && fail(err, "Không tải được dữ liệu Portal Host."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [authLoading, isHost, refreshHomestays, fail]);

  useEffect(() => {
    const t = setTimeout(() => {
      setBQuery(bSearch.trim());
      setBPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [bSearch]);

  useEffect(() => {
    if (!isHost) return;
    let active = true;
    setBLoading(true);
    (async () => {
      try {
        const res = await api.host.bookings({
          status: (bStatus || undefined) as BookingStatus,
          q: bQuery || undefined,
          page: bPage - 1,
          size: BOOKING_PAGE_SIZE,
        });
        const pending =
          bStatus === "CONFIRMED" && !bQuery
            ? res.totalElements
            : (await api.host.bookings({ status: "CONFIRMED", size: 1 })).totalElements;
        if (active) {
          setBookings(res);
          setPendingCheckins(pending);
        }
      } catch (err) {
        if (active) fail(err, "Không tải được danh sách đơn phòng.");
      } finally {
        if (active) setBLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isHost, bStatus, bQuery, bPage, bVer, fail]);

  useEffect(() => {
    if (!isHost || tab !== "payouts") return;
    let active = true;
    Promise.all([api.host.payoutSummary(), api.host.payouts(pPage - 1, PAYOUT_PAGE_SIZE)])
      .then(([s, p]) => active && (setSummary(s), setPayouts(p)))
      .catch((err) => active && fail(err, "Không tải được dữ liệu đối soát."));
    return () => {
      active = false;
    };
  }, [isHost, tab, pPage, pVer, fail]);

  const act = async (
    key: string,
    fn: () => Promise<unknown>,
    ok: string,
    failText: string,
    after?: () => void,
  ) => {
    if (busy) return;
    setBusy(key);
    const r = await run(fn, ok, failText);
    if (r.ok) after?.();
    setBusy(null);
  };
  const bookingAction = (b: Booking, action: "checkIn" | "checkOut" | "noShow", ok: string) =>
    act(
      `${action}-${b.id}`,
      () => api.host[action](b.id),
      ok,
      "Thao tác thất bại.",
      () => {
        setBVer((v) => v + 1);
        setPVer((v) => v + 1);
      },
    );

  const saveHomestay = async (body: HomestayInput) => {
    if (submitting) return;
    setSubmitting(true);
    const edit = editing;
    const r = await run(
      () => (edit ? api.host.updateHomestay(edit.id, body) : api.host.createHomestay(body)),
      edit
        ? "Đã cập nhật Homestay."
        : "Đã tạo Homestay mới (chờ Admin duyệt). Tiếp theo: thêm ít nhất 1 hạng phòng và 1 phòng bên dưới.",
      edit ? "Cập nhật Homestay thất bại." : "Tạo Homestay thất bại.",
    );
    if (r.ok) {
      try {
        await refreshHomestays(r.res.id);
      } catch (err) {
        fail(err, "Không tải lại được danh sách Homestay.");
      }
      setEditing(null);
      setFormKey((k) => k + 1);
    }
    setSubmitting(false);
  };
  const selectHomestay = async (id: number) => {
    try {
      selectedId.current = id;
      setEditing(null);
      setSelectedLockedDate(null);
      setPickingLockEnd(false);
      setDetail(await api.host.homestayDetail(id));
      roomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } catch (err) {
      fail(err, "Không tải được chi tiết Homestay.");
    }
  };
  const openHomestayPhotos = (h: HomestaySummary) => {
    const imgs = getHomestayGallery(h);
    if (imgs.length > 0) setLightbox({ images: imgs, index: 0, title: h.name });
  };
  const reloadAfterRooms = useCallback(async () => {
    await refreshHomestays();
  }, [refreshHomestays]);

  // Chặn quyền trước khi dựng PortalShell → ADMIN không bao giờ thấy nhãn HOST hay 'Homestay Của Bạn'.
  if (authLoading)
    return (
      <div className="min-h-screen bg-[#f4efeb] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-10 flex flex-col items-center gap-2 shadow-sm">
          <Loader2 className="w-7 h-7 animate-spin text-[#1c3d31]" />
          <span className="text-xs text-[#6b7280]">Đang tải...</span>
        </div>
      </div>
    );
  if (!isHost) {
    const home = { href: "/", label: "Về trang chủ" };
    const card =
      user?.role === "ADMIN"
        ? {
            title: "Bạn đang dùng tài khoản Quản trị viên",
            text: "Cổng này chỉ dành cho Chủ Homestay.",
            links: [{ href: "/admin", label: "Đi tới trang Quản trị", primary: true }, home],
          }
        : {
            title: "Khu vực dành cho Chủ Homestay",
            text: "Cần tài khoản Chủ Homestay để truy cập.",
            links: [
              ...(!user
                ? [{ href: "/login?redirect=/host", label: "Đăng nhập", primary: true }]
                : []),
              { href: "/register?role=HOST", label: "Đăng ký làm Chủ Homestay", primary: !!user },
              home,
            ],
          };
    return (
      <div className="min-h-screen bg-[#f4efeb] flex items-center justify-center p-4">
        <GuardCard {...card} />
      </div>
    );
  }

  const rooms =
    detail?.roomTypes.flatMap((rt) => rt.rooms.map((r) => ({ ...r, typeName: rt.name }))) ?? [];
  const selectedLockRoom =
    rooms.find((r) => String(r.id) === lock.roomId) ??
    rooms.find((r) => r.isActive) ??
    rooms[0] ??
    null;
  const selectedLockRoomId = selectedLockRoom?.id ?? null;
  const todayIso = toIsoDate(new Date());
  const datePresets = getLockDatePresets();
  const unlockTargetDate = selectedLockedDate || lock.startDate;

  const handleSelectAvailableDay = (day: string) => {
    setSelectedLockedDate(null);
    if (!pickingLockEnd || day < lock.startDate) {
      setLock((p) => ({ ...p, startDate: day, endDate: day }));
      setPickingLockEnd(true);
    } else {
      setLock((p) => ({ ...p, endDate: day }));
      setPickingLockEnd(false);
    }
  };
  const handleSelectLockedDay = (day: string) => {
    setSelectedLockedDate(day);
    setPickingLockEnd(false);
    setLock((p) => ({ ...p, startDate: day, endDate: day }));
  };

  const payoutColumns: Column<Payout>[] = [
    {
      head: "Mã đơn",
      cell: (p) => (
        <>
          <div className="font-mono font-bold text-[#1c3d31]">{p.bookingCode}</div>
          {p.homestayName && <div className="text-[#6b7280]">{p.homestayName}</div>}
        </>
      ),
    },
    { head: "Loại", cell: (p) => PAYOUT_TYPE_LABELS[p.payoutType] || p.payoutType },
    { head: "Doanh thu phòng", right: true, cell: (p) => formatVnd(p.baseRoomAmount) },
    {
      head: "Hoa hồng 15%",
      right: true,
      cell: (p) => <span className="text-[#6b7280]">-{formatVnd(p.platformCommission)}</span>,
    },
    {
      head: "Host nhận (85%)",
      right: true,
      cell: (p) => <span className="font-bold text-emerald-800">{formatVnd(p.hostAmount)}</span>,
    },
    { head: "Trạng thái", cell: (p) => <PayoutStatusBadge status={p.status} /> },
    { head: "Ngày giải ngân", cell: (p) => (p.releasedAt ? formatDateTimeVi(p.releasedAt) : "—") },
  ];
  const bookingList = bookings?.content ?? [];

  return (
    <PortalShell
      title="Quản Lý Chủ Homestay"
      roleLabel="HOST"
      activeTab={tab}
      onTabChange={setTab}
      navItems={[
        {
          id: "bookings",
          label: "Đơn phòng & Check-in",
          icon: CalendarCheck,
          badge: pendingCheckins,
        },
        { id: "homestays", label: "Homestay & Phòng", icon: Home },
        { id: "payouts", label: "Đối soát doanh thu", icon: Wallet },
      ]}
    >
      <FeedbackBanner
        feedback={feedback}
        onClose={() => setFeedback(null)}
        loginHref="/login?redirect=/host"
      />
      {loading ? (
        <div className="bg-white rounded-2xl p-12 flex flex-col items-center gap-2">
          <Loader2 className="w-7 h-7 animate-spin text-[#1c3d31]" />
          <span className="text-xs text-[#6b7280]">Đang tải dữ liệu Host...</span>
        </div>
      ) : tab === "bookings" ? (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-4 border border-black/10 flex flex-wrap items-center gap-3">
            <SegTabs
              options={BOOKING_TABS}
              value={bStatus}
              onChange={(k) => {
                setBStatus(k);
                setBPage(1);
              }}
            />
            <SearchBox
              value={bSearch}
              onChange={setBSearch}
              placeholder="Tìm mã đơn, tên khách hoặc SĐT..."
            />
          </div>
          {bLoading ? (
            <div className="bg-white rounded-2xl p-12 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1c3d31]" />
            </div>
          ) : bookingList.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center text-sm text-[#6b7280]">
              {bStatus || bQuery
                ? "Không có đơn đặt phòng nào khớp bộ lọc hiện tại."
                : "Chưa có đơn đặt phòng nào cho Homestay của bạn."}
            </div>
          ) : (
            bookingList.map((b) => (
              <div
                key={b.id}
                className={`${CARD} p-5 flex flex-col md:flex-row md:items-center justify-between gap-4`}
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
                    onClick={() => setContract(b)}
                    className="px-3.5 py-2 rounded-full border border-black/15 text-xs font-semibold text-[#1c3d31] hover:bg-[#f4efeb] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" /> Hợp đồng
                  </button>
                  {b.status === "CONFIRMED" && !b.checkedInAt && (
                    <>
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() =>
                          bookingAction(b, "checkIn", `Đã Check-in đơn ${b.bookingCode}`)
                        }
                        className="ag-btn-gold px-4 py-2 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Xác nhận Check-in
                      </button>
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() =>
                          bookingAction(b, "noShow", `Đã ghi nhận No-show đơn ${b.bookingCode}`)
                        }
                        className="px-3.5 py-2 rounded-full border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 cursor-pointer disabled:opacity-60"
                      >
                        No-show
                      </button>
                    </>
                  )}
                  {b.status === "CONFIRMED" && b.checkedInAt && !b.checkedOutAt && (
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() =>
                        bookingAction(
                          b,
                          "checkOut",
                          `Đã Check-out đơn ${b.bookingCode} & tạo đối soát 85/15`,
                        )
                      }
                      className="ag-btn-forest px-4 py-2 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Check-out & Đối soát
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
          <Pagination
            page={bPage}
            limit={BOOKING_PAGE_SIZE}
            total={bookings?.totalElements ?? 0}
            onPageChange={setBPage}
          />
        </div>
      ) : tab === "homestays" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-serif text-xl font-bold text-[#1c3d31]">
              Homestay Của Bạn ({homestays.length})
            </h2>
            {homestays.length === 0 && (
              <div className={`${CARD} p-6 text-center text-sm text-[#6b7280]`}>
                Bạn chưa có Homestay nào.
              </div>
            )}
            {homestays.map((h) => {
              const isSelected = detail?.id === h.id;
              const isEditing = editing?.id === h.id;
              const galleryImgs = getHomestayGallery(h);
              const galleryCount = galleryImgs.length;
              const thumbSrc = getHomestayImage(h);
              const hasInfo = Boolean(h.name?.trim() && h.zoneId && h.address?.trim());
              const descLen = h.description?.trim().length ?? 0;
              const hasDesc = descLen >= 30;
              const hasPhotos = galleryCount >= 5;
              const hasRooms = h.minBasePrice != null && h.totalActiveRooms >= 1;
              const canSubmit = hasInfo && hasDesc && hasPhotos && hasRooms;
              const showChecklist =
                h.approvalStatus === "DRAFT" || h.approvalStatus === "REJECTED";
              return (
                <div
                  key={h.id}
                  className={clsx(
                    CARD,
                    "p-4 space-y-3 transition-all",
                    isSelected && "ring-2 ring-[#d4af37] bg-[#fffdf7] border-[#d4af37]/40",
                  )}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {thumbSrc ? (
                        <button
                          type="button"
                          onClick={() => openHomestayPhotos(h)}
                          aria-label={`Xem bộ ảnh ${h.name}`}
                          className="relative group w-20 h-16 rounded-xl overflow-hidden shrink-0 border border-black/10 cursor-pointer bg-stone-100"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={thumbSrc}
                            alt={h.name}
                            loading="lazy"
                            onError={handleImageFallback}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                            <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                          </span>
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9px] font-semibold tabular-nums">
                            {galleryCount} ảnh
                          </span>
                        </button>
                      ) : (
                        <div className="relative w-20 h-16 rounded-xl shrink-0 border border-dashed border-black/15 bg-stone-100 flex flex-col items-center justify-center text-[10px] text-[#6b7280] text-center px-1">
                          <span>Chưa có ảnh</span>
                          <span className="text-[9px] font-semibold text-stone-500">0 ảnh</span>
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-serif font-bold text-[#1c3d31] truncate">
                            {h.name}
                          </span>
                          <ApprovalStatusBadge status={h.approvalStatus} />
                        </div>
                        <p className="text-xs text-[#6b7280] mt-1">
                          {h.zoneName} • {h.totalActiveRooms} phòng • Giá từ{" "}
                          {formatVnd(h.minBasePrice)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => selectHomestay(h.id)}
                        className={clsx(
                          "px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer",
                          isSelected
                            ? "bg-[#1c3d31] text-[#f0d870] shadow-xs"
                            : "bg-[#f4efeb] text-[#1c3d31] hover:bg-[#1c3d31] hover:text-white",
                        )}
                      >
                        Quản lý phòng
                      </button>
                      <button
                        type="button"
                        aria-pressed={isEditing}
                        onClick={() => {
                          setEditing(h);
                          setFormKey((k) => k + 1);
                        }}
                        className={clsx(
                          "px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1",
                          isEditing
                            ? "bg-[#d4af37] text-[#122a21]"
                            : "bg-[#f4efeb] text-[#1c3d31] hover:bg-[#1c3d31] hover:text-white",
                        )}
                      >
                        <Pencil className="w-3 h-3" /> Sửa
                      </button>
                      {h.approvalStatus === "APPROVED" && (
                        <Link
                          href={`/homestays/${h.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`${BTN_LIGHT} inline-flex items-center gap-1`}
                        >
                          <ExternalLink className="w-3 h-3" /> Xem trang
                        </Link>
                      )}
                    </div>
                  </div>

                  {showChecklist && (
                    <div className="rounded-xl bg-[#faf8f5] border border-black/10 p-3 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#1c3d31]">
                          Điều kiện gửi duyệt cho Admin
                        </span>
                        <button
                          type="button"
                          disabled={!canSubmit || !!busy}
                          onClick={() =>
                            act(
                              `submit-${h.id}`,
                              () => api.host.submitHomestay(h.id),
                              `Đã gửi duyệt "${h.name}" cho Admin.`,
                              "Không thể gửi duyệt Homestay.",
                              () => void refreshHomestays(h.id),
                            )
                          }
                          className="ag-btn-gold px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <Send className="w-3.5 h-3.5" /> Gửi duyệt cho Admin
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                        {[
                          [hasInfo, "Tên, Phân khu & Địa chỉ cụ thể"],
                          [hasDesc, `Mô tả đầy đủ (${descLen}/30 ký tự)`],
                          [hasPhotos, `Ảnh thực tế (${galleryCount}/5 ảnh)`],
                          [hasRooms, `Hạng phòng & Phòng hoạt động (${h.totalActiveRooms}/1)`],
                        ].map(([ok, label], idx) => (
                          <div
                            key={idx}
                            className={clsx(
                              "flex items-center gap-1.5 px-2.5 py-1 rounded-lg border",
                              ok
                                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                : "bg-amber-50 border-amber-200 text-amber-900",
                            )}
                          >
                            <span>{ok ? "✓" : "•"}</span>
                            <span>{label as string}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={roomRef}>
              {detail && (
                <HostRoomPanel
                  key={detail.id}
                  detail={detail}
                  run={run}
                  onChanged={reloadAfterRooms}
                />
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (selectedLockRoomId)
                  act(
                    "lock",
                    () =>
                      api.host.lockRoom(selectedLockRoomId, {
                        startDate: lock.startDate,
                        endDate: lock.endDate,
                        reason: lock.reason.trim(),
                      }),
                    `Đã khóa lịch phòng ${selectedLockRoom?.roomCode ?? ""} (${formatDateVi(lock.startDate)} → ${formatDateVi(lock.endDate)}).`,
                    "Khóa lịch thất bại.",
                    () => {
                      setPickingLockEnd(false);
                      setSelectedLockedDate(null);
                      setCalendarRefreshKey((k) => k + 1);
                    },
                  );
              }}
              className={`${CARD} p-5 space-y-4 text-xs`}
            >
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#d4af37]" />
                <h3 className="font-serif text-lg font-bold text-[#1c3d31]">
                  Khóa / Mở Khóa Lịch Phòng
                </h3>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 font-semibold text-[#1c3d31]">
                  <BedDouble className="w-4 h-4 text-[#d4af37]" />
                  <span>Chọn phòng theo Hạng phòng{detail ? ` — ${detail.name}` : ""}</span>
                </div>
                {rooms.length === 0 ? (
                  <p className="rounded-xl bg-[#faf8f5] border border-dashed border-black/15 px-3 py-3 text-[#6b7280]">
                    Chưa có phòng nào.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {detail?.roomTypes.map((rt) => (
                      <div
                        key={rt.id}
                        className="rounded-2xl border border-black/10 p-4 bg-[#f4efeb]/40 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-serif text-sm font-bold text-[#1c3d31]">
                              {rt.name}
                            </div>
                            <div className="text-[11px] text-[#6b7280] flex items-center gap-1.5 mt-0.5">
                              <Users className="w-3 h-3" /> Tối đa {rt.maxGuests} khách
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-bold text-[#1c3d31]">
                              {formatVnd(rt.basePrice)}
                            </span>
                            <span className="text-[11px] text-[#6b7280]"> / đêm</span>
                          </div>
                        </div>
                        <div
                          className="flex flex-wrap gap-2 pt-0.5"
                          role="group"
                          aria-label={`Chọn phòng thuộc ${rt.name}`}
                        >
                          {rt.rooms.length === 0 ? (
                            <span className="text-[11px] text-[#6b7280]">Chưa có phòng nào.</span>
                          ) : (
                            rt.rooms.map((room) => {
                              const active = selectedLockRoomId === room.id;
                              return (
                                <button
                                  key={room.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => {
                                    setLock((p) => ({ ...p, roomId: String(room.id) }));
                                    setSelectedLockedDate(null);
                                    setPickingLockEnd(false);
                                  }}
                                  className={clsx(
                                    "px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer inline-flex items-center gap-1.5",
                                    active
                                      ? "bg-[#1c3d31] text-[#f0d870] border-[#1c3d31] shadow-sm"
                                      : room.isActive
                                        ? "bg-white text-[#1c3d31] border-emerald-300 hover:border-[#1c3d31]"
                                        : "bg-stone-100 text-stone-500 border-stone-200 hover:border-stone-400",
                                  )}
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Phòng {room.roomCode}
                                  {!room.isActive && " (Tạm ngưng)"}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedLockRoom && (
                <RoomCalendar
                  roomId={selectedLockRoom.id}
                  roomLabel={`${selectedLockRoom.roomCode} (${selectedLockRoom.typeName})`}
                  checkIn={lock.startDate}
                  checkOut={lock.endDate}
                  allowLockedClick
                  rangeInclusive
                  selectedLockedDate={selectedLockedDate ?? undefined}
                  refreshKey={calendarRefreshKey}
                  onSelectDate={handleSelectAvailableDay}
                  onSelectLockedDate={handleSelectLockedDay}
                />
              )}

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#374151]">Chọn nhanh khoảng ngày</span>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn nhanh ngày">
                    {datePresets.map((p) => {
                      const active =
                        !selectedLockedDate &&
                        lock.startDate === p.startDate &&
                        lock.endDate === p.endDate;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedLockedDate(null);
                            setPickingLockEnd(false);
                            setLock((prev) => ({
                              ...prev,
                              startDate: p.startDate,
                              endDate: p.endDate,
                            }));
                          }}
                          className={chipBtnClass(active)}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <DateFieldVi
                    id="host-lock-start"
                    label="Từ ngày"
                    variant="card"
                    min={todayIso}
                    value={lock.startDate}
                    onChange={(nextStart) => {
                      if (!nextStart) return;
                      setSelectedLockedDate(null);
                      setPickingLockEnd(false);
                      setLock((p) => ({
                        ...p,
                        startDate: nextStart,
                        endDate: p.endDate && p.endDate >= nextStart ? p.endDate : nextStart,
                      }));
                    }}
                  />
                  <DateFieldVi
                    id="host-lock-end"
                    label="Đến ngày"
                    variant="card"
                    min={lock.startDate || todayIso}
                    value={lock.endDate}
                    onChange={(nextEnd) => {
                      if (!nextEnd) return;
                      setSelectedLockedDate(null);
                      setPickingLockEnd(false);
                      setLock((p) => ({
                        ...p,
                        endDate: nextEnd < p.startDate ? p.startDate : nextEnd,
                      }));
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Field label="Lý do khóa lịch">
                  <input
                    type="text"
                    required
                    placeholder="Lý do khóa lịch"
                    value={lock.reason}
                    onChange={(e) => setLock({ ...lock, reason: e.target.value })}
                    className={LOCK_INPUT}
                  />
                </Field>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn nhanh lý do">
                  {LOCK_REASON_PRESETS.map((reason) => {
                    const active = lock.reason.trim() === reason;
                    return (
                      <button
                        key={reason}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setLock((p) => ({ ...p, reason }))}
                        className={chipBtnClass(active)}
                      >
                        {reason}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={!!busy || !selectedLockRoomId || !lock.startDate}
                  className="ag-btn-forest px-4 py-2 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  <Lock className="w-3.5 h-3.5" /> Khóa ngày chọn
                </button>
                <button
                  type="button"
                  disabled={!!busy || !selectedLockRoomId || !unlockTargetDate}
                  onClick={() => {
                    if (!selectedLockRoomId || !unlockTargetDate) return;
                    const target = unlockTargetDate;
                    act(
                      "unlock",
                      () => api.host.unlockRoom(selectedLockRoomId, target),
                      `Đã mở khóa ngày ${formatDateVi(target)}.`,
                      "Mở khóa thất bại.",
                      () => {
                        setSelectedLockedDate(null);
                        setCalendarRefreshKey((k) => k + 1);
                      },
                    );
                  }}
                  className={clsx(
                    "px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-60",
                    selectedLockedDate
                      ? "ag-btn-gold"
                      : "border border-black/15 text-[#1c3d31] hover:bg-[#f4efeb]",
                  )}
                >
                  <Unlock className="w-3.5 h-3.5" /> Mở khóa ngày {formatDateVi(unlockTargetDate)}
                </button>
              </div>
            </form>
          </div>
          <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-3 h-fit">
            <div className="flex items-center gap-2">
              {editing ? (
                <Pencil className="w-5 h-5 text-[#d4af37]" />
              ) : (
                <Plus className="w-5 h-5 text-[#d4af37]" />
              )}
              <h3 className="font-serif text-lg font-bold text-[#1c3d31]">
                {editing ? `Sửa: ${editing.name}` : "Thêm Homestay Mới"}
              </h3>
            </div>
            <HomestayForm
              key={formKey}
              zones={zones}
              initial={editing}
              submitting={submitting}
              onSubmit={saveHomestay}
              onCancel={editing ? () => setEditing(null) : undefined}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="bg-[#1c3d31] text-white rounded-2xl p-6 grid sm:grid-cols-2 gap-4">
            {[
              {
                label: "Đã giải ngân (PAID)",
                amount: summary?.paidTotal,
                count: summary?.paidCount,
                color: "text-[#f0d870]",
              },
              {
                label: "Chờ giải ngân (PENDING)",
                amount: summary?.pendingTotal,
                count: summary?.pendingCount,
                color: "text-white",
              },
            ].map((s) => (
              <div key={s.label}>
                <span className="text-xs uppercase tracking-wider text-[#f0d870]">{s.label}</span>
                <div className={`font-serif text-3xl font-bold mt-1 ${s.color}`}>
                  {summary ? formatVnd(s.amount) : "—"}
                </div>
                <span className="text-xs px-3 py-1 rounded-full bg-white/10 inline-block mt-2">
                  {s.count ?? 0} kỳ đối soát
                </span>
              </div>
            ))}
          </div>
          <DataTable
            columns={payoutColumns}
            rows={payouts?.content ?? []}
            empty="Chưa có kỳ đối soát nào."
          />
          <Pagination
            page={pPage}
            limit={PAYOUT_PAGE_SIZE}
            total={payouts?.totalElements ?? 0}
            onPageChange={setPPage}
          />
        </div>
      )}
      <EContractModal booking={contract} onClose={() => setContract(null)} />
      <ImageLightbox
        images={lightbox?.images ?? []}
        index={lightbox ? lightbox.index : null}
        onClose={() => setLightbox(null)}
        onChangeIndex={(next) => setLightbox((prev) => (prev ? { ...prev, index: next } : null))}
        title={lightbox?.title}
      />
    </PortalShell>
  );
}
