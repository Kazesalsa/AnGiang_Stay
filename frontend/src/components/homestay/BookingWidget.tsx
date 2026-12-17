"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";
import { DateFieldVi } from "@/components/ui/DateFieldVi";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { addDays, formatDateVi, formatVnd, toIsoDate } from "@/lib/format";
import { trackEvent } from "@/lib/tracking";
import type { HomestayDetail, PricePreviewResponse } from "@/types/api";

interface BookingWidgetProps {
  homestay: HomestayDetail;
  selectedRoomId: number | null;
  onSelectRoom: (roomId: number) => void;
  checkIn: string;
  checkOut: string;
  onChangeDates: (checkIn: string, checkOut: string) => void;
}

export function BookingWidget({
  homestay,
  selectedRoomId,
  onSelectRoom,
  checkIn,
  checkOut,
  onChangeDates,
}: BookingWidgetProps) {
  const router = useRouter();
  const { user } = useAuth();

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
          }))
      ),
    [homestay.roomTypes]
  );

  const selectedRoom = allRooms.find((r) => r.id === selectedRoomId) || allRooms[0];

  const [guests, setGuests] = useState(2);
  const [voucherCode, setVoucherCode] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState("");
  const [selectedExpQty, setSelectedExpQty] = useState<Record<number, number>>({});
  const [preview, setPreview] = useState<PricePreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const experiencePayload = useMemo(
    () =>
      Object.entries(selectedExpQty)
        .filter(([, qty]) => qty > 0)
        .map(([experienceId, quantity]) => ({
          experienceId: Number(experienceId),
          quantity,
        })),
    [selectedExpQty]
  );

  useEffect(() => {
    if (!selectedRoom || !checkIn || !checkOut || checkOut <= checkIn) {
      setPreview(null);
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(null);

    api.public
      .pricingPreview({
        roomId: selectedRoom.id,
        checkIn,
        checkOut,
        experiences: experiencePayload,
        voucherCode: appliedVoucher || undefined,
      })
      .then((res) => {
        if (!cancelled) setPreview(res);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setPreview(null);
        setPreviewError(
          err instanceof ApiError ? err.message : "Không thể tính giá phòng."
        );
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRoom, checkIn, checkOut, experiencePayload, appliedVoucher]);

  const handleApplyVoucher = () => {
    setAppliedVoucher(voucherCode.trim().toUpperCase());
    trackEvent("add_to_cart", {
      homestayId: homestay.id,
      roomId: selectedRoom?.id,
      voucherCode: voucherCode.trim().toUpperCase(),
    });
  };

  const handleBookNow = async () => {
    if (!selectedRoom) return;
    setSubmitError(null);

    trackEvent("begin_checkout", {
      homestayId: homestay.id,
      roomId: selectedRoom.id,
      checkIn,
      checkOut,
      guests,
      totalAmount: preview?.totalAmount,
    });

    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(`/homestays/${homestay.slug}`)}`);
      return;
    }

    setSubmitting(true);
    try {
      const booking = await api.bookings.create({
        roomId: selectedRoom.id,
        checkIn,
        checkOut,
        guests,
        experiences: experiencePayload,
        voucherCode: appliedVoucher || undefined,
      });
      router.push(`/checkout/${booking.id}`);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof ApiError
          ? err.message
          : "Không thể tạo đơn đặt phòng. Vui lòng thử lại."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const todayIso = toIsoDate(new Date());

  return (
    <div className="bg-white rounded-2xl border border-[#1c3d31]/10 shadow-[0_12px_36px_rgba(18,42,33,0.1)] p-6 space-y-5">
      <div className="pb-4 border-b border-black/5">
        <div className="text-2xl font-serif font-bold text-[#1c3d31]">
          {formatVnd(selectedRoom?.basePrice)}
          <span className="text-sm font-sans font-normal text-[#6b7280]"> / đêm</span>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#1c3d31] mb-1.5">
          Chọn phòng
        </label>
        <select
          value={selectedRoom?.id ?? ""}
          onChange={(e) => {
            const id = Number(e.target.value);
            onSelectRoom(id);
            trackEvent("add_to_cart", { homestayId: homestay.id, roomId: id });
          }}
          className="w-full rounded-xl border border-black/15 bg-[#f4efeb]/50 px-3.5 py-2.5 text-sm font-medium text-[#1c3d31] focus:outline-none focus:border-[#1c3d31]"
        >
          {allRooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.roomCode} — {r.roomTypeName} ({formatVnd(r.basePrice)})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <DateFieldVi
          id="widget-checkin"
          label="Nhận phòng"
          variant="card"
          min={todayIso}
          value={checkIn}
          onChange={(nextIn) => {
            if (!nextIn) return;
            const safeIn = nextIn < todayIso ? todayIso : nextIn;
            const nextOut = safeIn >= checkOut ? addDays(safeIn, 1) : checkOut;
            onChangeDates(safeIn, nextOut);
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
        <label className="flex items-center gap-1 text-xs font-semibold text-[#1c3d31] mb-1.5">
          <Users className="w-3.5 h-3.5" /> Số khách (tối đa {selectedRoom?.maxGuests || 4})
        </label>
        <input
          type="number"
          min={1}
          max={selectedRoom?.maxGuests || 10}
          value={guests}
          onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
          className="w-full rounded-xl border border-black/15 px-3.5 py-2 text-sm focus:outline-none focus:border-[#1c3d31]"
        />
      </div>

      {homestay.nearbyExperiences.length > 0 && (
        <div className="pt-2 border-t border-black/5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1c3d31] mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#d4af37]" />
            Đặt kèm trải nghiệm bản địa
          </div>
          <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
            {homestay.nearbyExperiences.map((exp) => {
              const qty = selectedExpQty[exp.id] || 0;
              return (
                <div
                  key={exp.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#f4efeb]/70 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#1c3d31] truncate">{exp.name}</div>
                    <div className="text-[#6b7280]">{formatVnd(exp.price)} / khách</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedExpQty((prev) => ({
                          ...prev,
                          [exp.id]: Math.max(0, (prev[exp.id] || 0) - 1),
                        }))
                      }
                      className="w-6 h-6 rounded-full bg-white border border-black/15 font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-5 text-center font-semibold">{qty}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedExpQty((prev) => ({
                          ...prev,
                          [exp.id]: (prev[exp.id] || 0) + 1,
                        }));
                        trackEvent("add_to_cart", {
                          homestayId: homestay.id,
                          experienceId: exp.id,
                        });
                      }}
                      className="w-6 h-6 rounded-full bg-[#1c3d31] text-white font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="pt-2 border-t border-black/5">
        <label className="flex items-center gap-1 text-xs font-semibold text-[#1c3d31] mb-1.5">
          <Tag className="w-3.5 h-3.5 text-[#d4af37]" /> Mã giảm giá
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Nhập mã ưu đãi"
            value={voucherCode}
            onChange={(e) => setVoucherCode(e.target.value)}
            className="flex-1 rounded-xl border border-black/15 px-3 py-2 text-sm uppercase focus:outline-none focus:border-[#1c3d31]"
          />
          <button
            type="button"
            onClick={handleApplyVoucher}
            className="px-4 py-2 rounded-xl bg-[#1c3d31] text-white text-xs font-semibold hover:bg-[#122a21] cursor-pointer"
          >
            Áp dụng
          </button>
        </div>
      </div>

      {(previewLoading || preview || previewError) && (
        <div className="rounded-xl bg-[#f4efeb] p-4 space-y-2 text-sm">
          {previewLoading ? (
            <div className="flex items-center gap-2 text-xs text-[#6b7280]">
              <Loader2 className="w-4 h-4 animate-spin text-[#1c3d31]" />
              Đang tính giá...
            </div>
          ) : preview ? (
            <>
              {preview.nightBreakdowns.length > 0 && (
                <div className="space-y-1 pb-2 border-b border-black/10 text-xs">
                  {preview.nightBreakdowns.map((n) => (
                    <div key={n.stayDate} className="flex items-center justify-between text-[#2c2c2c]">
                      <span>{formatDateVi(n.stayDate)}</span>
                      <span className="font-medium">{formatVnd(n.nightPrice)}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-between text-xs text-[#6b7280]">
                <span>Tiền phòng ({preview.nights} đêm)</span>
                <span className="font-medium text-[#2c2c2c]">{formatVnd(preview.roomRevenue)}</span>
              </div>
              {preview.experienceRevenue > 0 && (
                <div className="flex justify-between text-xs text-[#6b7280]">
                  <span>Trải nghiệm bản địa</span>
                  <span className="font-medium text-[#2c2c2c]">
                    {formatVnd(preview.experienceRevenue)}
                  </span>
                </div>
              )}
              {preview.voucherDiscount > 0 && (
                <div className="flex justify-between text-xs text-emerald-700 font-medium">
                  <span>Giảm giá ({preview.voucherCode})</span>
                  <span>-{formatVnd(preview.voucherDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-2 border-t border-black/10">
                <span className="font-semibold text-[#1c3d31]">Tổng thanh toán</span>
                <span className="text-lg font-bold text-[#1c3d31]">
                  {formatVnd(preview.totalAmount)}
                </span>
              </div>
            </>
          ) : null}

          {previewError && (
            <p className="text-xs text-amber-800 flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{previewError}</span>
            </p>
          )}
        </div>
      )}

      {submitError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}

      <button
        type="button"
        disabled={submitting || !selectedRoom}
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
  );
}
