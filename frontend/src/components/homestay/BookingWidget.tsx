"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Sparkles,
  Tag,
  Users,
  X,
} from "lucide-react";
import { DateFieldVi } from "@/components/ui/DateFieldVi";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { addDays, formatDateVi, formatVnd, toIsoDate } from "@/lib/format";
import { getBookingAttribution, trackEvent } from "@/lib/tracking";
import type { HomestayDetail, PricePreviewResponse, Voucher } from "@/types/api";

interface BookingWidgetProps {
  homestay: HomestayDetail;
  selectedRoomId: number | null;
  onSelectRoom: (roomId: number) => void;
  initialTodayIso?: string;
  checkIn: string;
  checkOut: string;
  onChangeDates: (checkIn: string, checkOut: string) => void;
}

const LABEL = "block text-xs font-semibold text-[#1c3d31] mb-1.5";
const FIELD =
  "w-full rounded-xl border border-black/15 px-3.5 py-2 text-sm focus:outline-none focus:border-[#1c3d31]";

/** Khối thu gọn cho phần tùy chọn (trải nghiệm, voucher) để widget luôn vừa khung nhìn. */
function Collapsible({
  icon,
  title,
  hint,
  open,
  onToggle,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  hint?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-black/5 pt-2">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 py-1 text-xs font-semibold text-[#1c3d31] cursor-pointer"
      >
        <span className="flex items-center gap-1.5">
          {icon}
          {title}
          {hint && <span className="font-normal text-emerald-700">{hint}</span>}
        </span>
        <ChevronDown className={clsx("w-4 h-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="mt-2 space-y-2">{children}</div>}
    </div>
  );
}

const Row = ({ label, value, className }: { label: string; value: string; className?: string }) => (
  <div className={clsx("flex justify-between text-xs text-[#4b5563]", className)}>
    <span>{label}</span>
    <span className={clsx("font-medium", !className && "text-[#2c2c2c]")}>{value}</span>
  </div>
);

const Alert = ({
  children,
  tone = "amber",
}: {
  children: React.ReactNode;
  tone?: "amber" | "rose";
}) => (
  <div
    className={clsx(
      "p-2.5 rounded-xl border text-xs flex items-start gap-1.5",
      tone === "amber"
        ? "bg-amber-50 border-amber-200 text-amber-900"
        : "bg-rose-50 border-rose-200 text-rose-800",
    )}
  >
    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
    <span>{children}</span>
  </div>
);

export function BookingWidget({
  homestay,
  selectedRoomId,
  onSelectRoom,
  initialTodayIso,
  checkIn,
  checkOut,
  onChangeDates,
}: BookingWidgetProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [todayIso] = useState(() => initialTodayIso || toIsoDate(new Date()));
  const allRooms = useMemo(
    () =>
      homestay.roomTypes.flatMap((rt) =>
        rt.rooms
          .filter((r) => r.isActive)
          .map((r) => ({
            ...r,
            basePrice: rt.basePrice,
            maxGuests: rt.maxGuests,
            roomTypeName: rt.name,
          })),
      ),
    [homestay.roomTypes],
  );
  const selectedRoom = allRooms.find((r) => r.id === selectedRoomId) || allRooms[0];
  const maxGuests = selectedRoom?.maxGuests || 4;

  const [guests, setGuests] = useState(2);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [voucherCode, setVoucherCode] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState("");
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [expQty, setExpQty] = useState<Record<number, number>>({});
  const [preview, setPreview] = useState<PricePreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [openExp, setOpenExp] = useState(false);
  const [openVoucher, setOpenVoucher] = useState(false);

  useEffect(() => {
    let active = true;
    api.public
      .vouchers()
      .then((list) => active && setVouchers(list))
      .catch(() => undefined);
    try {
      const saved = window.sessionStorage.getItem("ag_saved_voucher");
      if (saved) {
        setVoucherCode(saved);
        setOpenVoucher(true);
      }
    } catch {
      /* sessionStorage bị chặn */
    }
    return () => {
      active = false;
    };
  }, []);

  const experiencePayload = useMemo(
    () =>
      Object.entries(expQty)
        .filter(([, quantity]) => quantity > 0)
        .map(([experienceId, quantity]) => ({ experienceId: Number(experienceId), quantity })),
    [expQty],
  );
  const expCount = experiencePayload.reduce((sum, e) => sum + e.quantity, 0);

  useEffect(() => {
    if (!selectedRoom || !checkIn || !checkOut || checkOut <= checkIn) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    const base = { roomId: selectedRoom.id, checkIn, checkOut, experiences: experiencePayload };
    setPreviewLoading(true);
    setPreviewError(null);
    api.public
      .pricingPreview({ ...base, voucherCode: appliedVoucher || undefined })
      .then((res) => {
        if (!cancelled) {
          setPreview(res);
          if (appliedVoucher) setVoucherError(null);
        }
      })
      .catch(async (err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof ApiError ? err.message : "Không thể tính giá phòng.";
        if (!appliedVoucher) {
          setPreview(null);
          setPreviewError(msg);
          return;
        }
        // Voucher chưa đủ điều kiện: giữ bảng giá phòng không voucher
        setVoucherError(msg);
        setOpenVoucher(true);
        setAppliedVoucher("");
        const fallback = await api.public.pricingPreview(base).catch(() => null);
        if (!cancelled) setPreview(fallback);
      })
      .finally(() => !cancelled && setPreviewLoading(false));
    return () => {
      cancelled = true;
    };
  }, [selectedRoom, checkIn, checkOut, experiencePayload, appliedVoucher]);

  const applyCode = (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    setVoucherCode(clean);
    setVoucherError(null);
    setAppliedVoucher(clean);
    if (clean)
      trackEvent("add_to_cart", {
        homestayId: homestay.id,
        roomId: selectedRoom?.id,
        voucherCode: clean,
      });
  };
  const removeVoucher = () => {
    setAppliedVoucher("");
    setVoucherError(null);
  };
  const changeExp = (id: number, delta: number) => {
    setExpQty((prev) => ({ ...prev, [id]: Math.max(0, (prev[id] || 0) + delta) }));
    if (delta > 0) trackEvent("add_to_cart", { homestayId: homestay.id, experienceId: id });
  };

  const handleBookNow = async () => {
    if (!selectedRoom || submitting) return;
    setSubmitError(null);
    trackEvent("begin_checkout", {
      homestayId: homestay.id,
      roomId: selectedRoom.id,
      checkIn,
      checkOut,
      guests,
      totalAmount: preview?.totalAmount,
    });
    if (!user)
      return router.push(`/login?redirect=${encodeURIComponent(`/homestays/${homestay.slug}`)}`);
    setSubmitting(true);
    try {
      const booking = await api.bookings.create({
        roomId: selectedRoom.id,
        checkIn,
        checkOut,
        guests,
        experiences: experiencePayload,
        voucherCode:
          preview?.voucherCode && preview.voucherDiscount > 0 ? preview.voucherCode : undefined,
        ...getBookingAttribution(),
      });
      router.push(`/checkout/${booking.id}`);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof ApiError ? err.message : "Không thể tạo đơn đặt phòng. Vui lòng thử lại.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const gross = (preview?.roomRevenue || 0) + (preview?.experienceRevenue || 0);
  const applied = preview?.voucherCode && preview.voucherDiscount > 0 ? preview : null;
  const [roomBusy, setRoomBusy] = useState(false);

  useEffect(() => {
    if (!selectedRoom || !checkIn || !checkOut || checkOut <= checkIn) {
      setRoomBusy(false);
      return;
    }
    if (selectedRoom.available === false) {
      setRoomBusy(true);
      return;
    }
    let active = true;
    api.public
      .roomCalendar(selectedRoom.id, { fromDate: checkIn, toDate: addDays(checkOut, -1) })
      .then((days) => {
        if (!active) return;
        setRoomBusy(days.some((d) => d.status !== "AVAILABLE"));
      })
      .catch(() => active && setRoomBusy(false));
    return () => {
      active = false;
    };
  }, [selectedRoom, checkIn, checkOut]);

  return (
    <div className="bg-white rounded-2xl border border-[#1c3d31]/10 shadow-[0_12px_36px_rgba(18,42,33,0.1)] flex flex-col lg:max-h-[calc(100vh-7.5rem)]">
      <div className="p-5 pb-4 space-y-3.5 overflow-y-auto min-h-0">
        <div className="pb-3 border-b border-black/5 text-2xl font-serif font-bold text-[#1c3d31]">
          {formatVnd(selectedRoom?.basePrice)}
          <span className="text-sm font-sans font-normal text-[#4b5563]"> / đêm</span>
        </div>

        <div>
          <label htmlFor="widget-room" className={LABEL}>
            Chọn phòng
          </label>
          <select
            id="widget-room"
            value={selectedRoom?.id ?? ""}
            onChange={(e) => {
              onSelectRoom(Number(e.target.value));
              trackEvent("add_to_cart", {
                homestayId: homestay.id,
                roomId: Number(e.target.value),
              });
            }}
            className={clsx(FIELD, "bg-[#f4efeb]/50 font-medium text-[#1c3d31]")}
          >
            {allRooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.roomCode} — {r.roomTypeName} ({formatVnd(r.basePrice)})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <DateFieldVi
            id="widget-checkin"
            label="Nhận phòng"
            variant="card"
            min={todayIso}
            value={checkIn}
            onChange={(nextIn) => {
              if (!nextIn) return;
              const safeIn = nextIn < todayIso ? todayIso : nextIn;
              onChangeDates(safeIn, safeIn >= checkOut ? addDays(safeIn, 1) : checkOut);
            }}
          />
          <DateFieldVi
            id="widget-checkout"
            label="Trả phòng"
            variant="card"
            min={addDays(checkIn || todayIso, 1)}
            value={checkOut}
            onChange={(nextOut) => {
              if (!nextOut) return;
              const minOut = addDays(checkIn || todayIso, 1);
              onChangeDates(checkIn, nextOut < minOut ? minOut : nextOut);
            }}
          />
        </div>

        <div>
          <label htmlFor="widget-guests" className={clsx(LABEL, "flex items-center gap-1")}>
            <Users className="w-3.5 h-3.5" /> Số khách (tối đa {maxGuests})
          </label>
          <input
            id="widget-guests"
            type="number"
            min={1}
            max={maxGuests}
            value={guests}
            onChange={(e) =>
              setGuests(Math.min(maxGuests, Math.max(1, Number(e.target.value) || 1)))
            }
            className={FIELD}
          />
        </div>

        {homestay.nearbyExperiences.length > 0 && (
          <Collapsible
            icon={<Sparkles className="w-3.5 h-3.5 text-[#d4af37]" />}
            title="Đặt kèm trải nghiệm bản địa"
            hint={expCount > 0 ? `(${expCount} đã chọn)` : undefined}
            open={openExp}
            onToggle={() => setOpenExp((v) => !v)}
          >
            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {homestay.nearbyExperiences.map((exp) => (
                <div
                  key={exp.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#f4efeb]/70 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#1c3d31] truncate">{exp.name}</div>
                    <div className="text-[#4b5563]">{formatVnd(exp.price)} / khách</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Giảm ${exp.name}`}
                      onClick={() => changeExp(exp.id, -1)}
                      className="w-6 h-6 rounded-full bg-white border border-black/15 font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-5 text-center font-semibold">{expQty[exp.id] || 0}</span>
                    <button
                      type="button"
                      aria-label={`Tăng ${exp.name}`}
                      onClick={() => changeExp(exp.id, 1)}
                      className="w-6 h-6 rounded-full bg-[#1c3d31] text-white font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Collapsible>
        )}

        <Collapsible
          icon={<Tag className="w-3.5 h-3.5 text-[#d4af37]" />}
          title="Mã giảm giá"
          hint={applied ? `(${applied.voucherCode})` : undefined}
          open={openVoucher}
          onToggle={() => setOpenVoucher((v) => !v)}
        >
          <div className="flex gap-2">
            <input
              type="text"
              aria-label="Mã giảm giá"
              placeholder="Nhập mã ưu đãi"
              value={voucherCode}
              onChange={(e) => {
                setVoucherCode(e.target.value);
                setVoucherError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyCode(voucherCode);
                }
              }}
              className="flex-1 min-w-0 rounded-xl border border-black/15 px-3 py-2 text-sm uppercase font-mono focus:outline-none focus:border-[#1c3d31]"
            />
            <button
              type="button"
              onClick={() => applyCode(voucherCode)}
              className="px-4 py-2 rounded-xl bg-[#1c3d31] text-white text-xs font-semibold hover:bg-[#122a21] cursor-pointer shrink-0"
            >
              Áp dụng
            </button>
          </div>
          {vouchers.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {vouchers.map((v) => {
                const selected = applied?.voucherCode?.toUpperCase() === v.code.toUpperCase();
                const eligible = gross === 0 || gross >= v.minOrder;
                const off =
                  v.discountType === "PERCENT" ? `${v.discountValue}%` : formatVnd(v.discountValue);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => (selected ? removeVoucher() : applyCode(v.code))}
                    title={`Giảm ${off} — Đơn tối thiểu ${formatVnd(v.minOrder)}`}
                    className={clsx(
                      "px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1",
                      selected
                        ? "bg-[#1c3d31] text-[#f0d870] border-[#1c3d31]"
                        : eligible
                          ? "bg-[#f4efeb] text-[#1c3d31] border-[#d4af37]/60 hover:bg-[#e9e0d6]"
                          : "bg-[#faf8f5] text-[#4b5563] border-black/10 hover:border-black/25",
                    )}
                  >
                    <span className="font-mono">{v.code}</span>
                    <span>
                      (
                      {v.discountType === "PERCENT"
                        ? `-${v.discountValue}%`
                        : `-${Math.round(v.discountValue / 1000)}k`}
                      )
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {voucherError && <Alert>{voucherError}</Alert>}
        </Collapsible>

        {applied && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            <span className="font-semibold">
              Đã áp dụng <strong>{applied.voucherCode}</strong> (-
              {formatVnd(applied.voucherDiscount)})
            </span>
            <button
              type="button"
              onClick={removeVoucher}
              className="inline-flex items-center gap-0.5 font-semibold text-emerald-900 hover:text-rose-700 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              Gỡ
            </button>
          </div>
        )}
      </div>

      {/* Tóm tắt giá + nút đặt luôn nằm cuối widget, thấy ngay không cần cuộn */}
      <div className="p-5 pt-3 border-t border-black/5 space-y-3 shrink-0">
        {(previewLoading || preview || previewError) && (
          <div className="rounded-xl bg-[#f4efeb] p-3.5 space-y-1.5 text-sm">
            {previewLoading ? (
              <div className="flex items-center gap-2 text-xs text-[#4b5563]">
                <Loader2 className="w-4 h-4 animate-spin text-[#1c3d31]" />
                Đang tính giá...
              </div>
            ) : preview ? (
              <>
                {preview.nightBreakdowns.length > 0 && (
                  <details className="text-xs pb-1.5 border-b border-black/10">
                    <summary className="cursor-pointer text-[#4b5563] font-medium">
                      Chi tiết giá từng đêm
                    </summary>
                    <div className="mt-1.5 space-y-1 max-h-24 overflow-y-auto pr-1">
                      {preview.nightBreakdowns.map((n) => (
                        <Row
                          key={n.stayDate}
                          label={formatDateVi(n.stayDate)}
                          value={formatVnd(n.nightPrice)}
                        />
                      ))}
                    </div>
                  </details>
                )}
                <Row
                  label={`Tiền phòng (${preview.nights} đêm)`}
                  value={formatVnd(preview.roomRevenue)}
                />
                {preview.experienceRevenue > 0 && (
                  <Row label="Trải nghiệm bản địa" value={formatVnd(preview.experienceRevenue)} />
                )}
                {preview.voucherDiscount > 0 && (
                  <Row
                    className="text-emerald-700 font-semibold"
                    label={`Giảm giá (${preview.voucherCode})`}
                    value={`-${formatVnd(preview.voucherDiscount)}`}
                  />
                )}
                <div className="flex justify-between items-baseline pt-1.5 border-t border-black/10">
                  <span className="font-semibold text-[#1c3d31]">Tổng thanh toán</span>
                  <span className="text-lg font-bold text-[#1c3d31]">
                    {formatVnd(preview.totalAmount)}
                  </span>
                </div>
              </>
            ) : null}
            {previewError && <p className="text-xs text-amber-800">{previewError}</p>}
          </div>
        )}

        {roomBusy && (
          <Alert tone="amber">
            Phòng {selectedRoom?.roomCode} đã kín hoặc bị khóa trong khoảng ngày đã chọn. Vui lòng
            chọn phòng hoặc ngày khác.
          </Alert>
        )}

        {submitError && <Alert tone="rose">{submitError}</Alert>}

        <button
          type="button"
          disabled={submitting || !selectedRoom || roomBusy}
          onClick={handleBookNow}
          className="w-full ag-btn-gold py-3.5 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Đang xử lý...
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4" />
              {user ? "Đặt phòng ngay" : "Đăng nhập để đặt phòng"}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
