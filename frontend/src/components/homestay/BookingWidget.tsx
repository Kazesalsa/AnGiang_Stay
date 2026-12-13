"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Loader2,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";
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

  // Tự động gọi API tính giá linh hoạt (Dynamic Pricing Preview) mỗi khi đổi phòng/ngày/trải nghiệm/voucher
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
        const msg = err instanceof ApiError ? err.message : "Không thể tính giá tạm tính";
        // Nếu backend offline, tự tính ước lượng cơ bản để UI không trống
        if (err instanceof ApiError && err.status === 0) {
          const nights = Math.max(
            1,
            Math.round(
              (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000
            )
          );
          const roomRev = selectedRoom.basePrice * nights;
          const expRev = experiencePayload.reduce((sum, item) => {
            const exp = homestay.nearbyExperiences.find((e) => e.id === item.experienceId);
            return sum + (exp ? exp.price * item.quantity : 0);
          }, 0);
          setPreview({
            roomId: selectedRoom.id,
            roomCode: selectedRoom.roomCode,
            roomTypeName: selectedRoom.roomTypeName,
            homestayName: homestay.name,
            checkIn,
            checkOut,
            nights,
            nightBreakdowns: [],
            roomRevenue: roomRev,
            experienceRevenue: expRev,
            voucherCode: appliedVoucher || null,
            voucherDiscount: 0,
            totalAmount: roomRev + expRev,
          });
          setPreviewError("Đang hiển thị giá ước tính (Backend chưa bật).");
        } else {
          setPreview(null);
          setPreviewError(msg);
        }
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRoom, checkIn, checkOut, experiencePayload, appliedVoucher, homestay.name, homestay.nearbyExperiences]);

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
          : "Không thể tạo đơn giữ chỗ. Vui lòng thử lại."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const todayIso = toIsoDate(new Date());

  return (
    <div className="bg-white rounded-2xl border border-[#1c3d31]/10 shadow-[0_12px_36px_rgba(18,42,33,0.1)] p-6 space-y-5">
      <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-black/5">
        <div>
          <span className="text-xs uppercase tracking-wider font-semibold text-[#d4af37]">
            Đặt phòng trực tuyến
          </span>
          <div className="text-2xl font-serif font-bold text-[#1c3d31] mt-0.5">
            {formatVnd(selectedRoom?.basePrice)}
            <span className="text-sm font-sans font-normal text-[#6b7280]"> / đêm gốc</span>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold">
          Giữ chỗ 15 phút
        </span>
      </div>

      {/* Chọn phòng vật lý */}
      <div>
        <label className="block text-xs font-semibold text-[#1c3d31] mb-1.5">
          Chọn phòng vật lý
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
              {r.roomCode} — {r.roomTypeName} ({formatVnd(r.basePrice)}, tối đa {r.maxGuests} khách)
            </option>
          ))}
        </select>
      </div>

      {/* Ngày nhận / trả phòng */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="flex items-center gap-1 text-xs font-semibold text-[#1c3d31] mb-1.5">
            <Calendar className="w-3.5 h-3.5" /> Nhận phòng
          </label>
          <input
            type="date"
            min={todayIso}
            value={checkIn}
            onChange={(e) => {
              const nextIn = e.target.value;
              const nextOut = nextIn >= checkOut ? addDays(nextIn, 1) : checkOut;
              onChangeDates(nextIn, nextOut);
            }}
            className="w-full rounded-xl border border-black/15 px-3 py-2 text-sm focus:outline-none focus:border-[#1c3d31]"
          />
        </div>
        <div>
          <label className="flex items-center gap-1 text-xs font-semibold text-[#1c3d31] mb-1.5">
            <Calendar className="w-3.5 h-3.5" /> Trả phòng
          </label>
          <input
            type="date"
            min={addDays(checkIn || todayIso, 1)}
            value={checkOut}
            onChange={(e) => onChangeDates(checkIn, e.target.value)}
            className="w-full rounded-xl border border-black/15 px-3 py-2 text-sm focus:outline-none focus:border-[#1c3d31]"
          />
        </div>
      </div>

      {/* Số khách */}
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

      {/* Trải nghiệm bản địa đặt kèm */}
      {homestay.nearbyExperiences.length > 0 && (
        <div className="pt-2 border-t border-black/5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1c3d31] mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#d4af37]" />
            Đặt kèm trải nghiệm bản địa (tùy chọn)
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
                    <div className="text-[#6b7280]">{formatVnd(exp.price)} / vé</div>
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

      {/* Mã Voucher */}
      <div className="pt-2 border-t border-black/5">
        <label className="flex items-center gap-1 text-xs font-semibold text-[#1c3d31] mb-1.5">
          <Tag className="w-3.5 h-3.5 text-[#d4af37]" /> Mã giảm giá (Voucher)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="VD: ANGIANG10"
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

      {/* Chi tiết giá linh hoạt từng đêm */}
      <div className="rounded-xl bg-[#f4efeb] p-4 space-y-2 text-sm">
        {previewLoading ? (
          <div className="flex items-center gap-2 text-xs text-[#6b7280]">
            <Loader2 className="w-4 h-4 animate-spin text-[#1c3d31]" />
            Đang tính giá linh hoạt theo mùa...
          </div>
        ) : preview ? (
          <>
            {preview.nightBreakdowns.length > 0 && (
              <div className="space-y-1 pb-2 border-b border-black/10 text-xs">
                {preview.nightBreakdowns.map((n) => (
                  <div key={n.stayDate} className="flex items-center justify-between text-[#2c2c2c]">
                    <span>
                      {formatDateVi(n.stayDate)}{" "}
                      <span className="text-[#6b7280]">
                        ({n.appliedRule} ×{n.factor})
                      </span>
                    </span>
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
            Đang giữ chỗ...
          </>
        ) : (
          <>
            <CheckCircle2 className="w-4 h-4" />
            {user ? "Giữ chỗ & Thanh toán VietQR" : "Đăng nhập để đặt phòng"}
          </>
        )}
      </button>

      <p className="text-[11px] text-[#6b7280] text-center leading-relaxed">
        Hoàn tiền 100% nếu hủy trước 48h check-in • Hoàn 50% trước 24h • Thanh toán
        giữ hộ Escrow an toàn qua PayOS VietQR.
      </p>
    </div>
  );
}
