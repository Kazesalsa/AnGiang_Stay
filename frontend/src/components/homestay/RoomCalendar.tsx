"use client";

import React, { useCallback, useEffect, useState } from "react";
import clsx from "clsx";
import { CalendarDays, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import { addDays, toIsoDate } from "@/lib/format";
import type { RoomCalendarDay } from "@/types/api";

const STATUS_STYLE: Record<RoomCalendarDay["status"], string> = {
  AVAILABLE:
    "bg-emerald-50 text-emerald-900 border-emerald-200 hover:border-[#1c3d31] cursor-pointer",
  PENDING_HOLD: "bg-amber-100 text-amber-900 border-amber-300 cursor-not-allowed",
  BOOKED: "bg-rose-100 text-rose-800 border-rose-200 line-through cursor-not-allowed",
  LOCKED: "bg-stone-200 text-stone-600 border-stone-300 cursor-not-allowed",
};
const LEGEND = [
  ["bg-emerald-100 border-emerald-300", "Còn trống"],
  ["bg-amber-100 border-amber-300", "Đang giữ chỗ"],
  ["bg-rose-100 border-rose-300", "Đã đặt"],
  ["bg-stone-200 border-stone-300", "Đã khóa"],
];

export function RoomCalendar({
  roomId,
  roomLabel,
  Heading = "h3",
  checkIn,
  checkOut,
  onSelectDate,
  allowLockedClick = false,
  rangeInclusive = false,
  selectedLockedDate,
  refreshKey,
  onSelectLockedDate,
}: {
  roomId: number | null;
  roomLabel?: string;
  Heading?: "h2" | "h3" | "h4";
  checkIn?: string;
  checkOut?: string;
  onSelectDate?: (isoDate: string) => void;
  allowLockedClick?: boolean;
  rangeInclusive?: boolean;
  selectedLockedDate?: string;
  refreshKey?: number;
  onSelectLockedDate?: (isoDate: string) => void;
}) {
  const [days, setDays] = useState<RoomCalendarDay[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchCalendar = useCallback(async () => {
    if (!roomId) return;
    setLoading(true);
    try {
      const fromDate = toIsoDate(new Date());
      setDays(await api.public.roomCalendar(roomId, { fromDate, toDate: addDays(fromDate, 27) }));
    } catch {
      setDays([]);
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    fetchCalendar();
    const timer = setInterval(fetchCalendar, 25000);
    return () => clearInterval(timer);
  }, [fetchCalendar, refreshKey]);

  if (!roomId)
    return (
      <div className="p-5 rounded-2xl bg-[#f4efeb] text-sm text-[#4b5563]">Chưa chọn phòng.</div>
    );

  return (
    <div className="bg-white rounded-2xl border border-black/5 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-[#1c3d31]" aria-hidden="true" />
          <Heading className="font-serif text-base font-bold text-[#1c3d31]">
            Lịch phòng {roomLabel || `#${roomId}`}
          </Heading>
        </div>
        <button
          type="button"
          onClick={fetchCalendar}
          disabled={loading}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1c3d31] hover:text-[#d4af37] cursor-pointer"
        >
          <RefreshCw className={clsx("w-3.5 h-3.5", loading && "animate-spin")} />
          Làm mới
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs mb-4">
        {LEGEND.map(([color, text]) => (
          <span key={text} className="inline-flex items-center gap-1.5">
            <span className={clsx("w-3 h-3 rounded border", color)} />
            {text}
          </span>
        ))}
      </div>
      {days.length === 0 ? (
        <p className="text-sm text-[#4b5563] py-4 text-center">Chưa tải được lịch phòng.</p>
      ) : (
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {days.map((day) => {
            const isAvailable = day.status === "AVAILABLE";
            const isLockedClickable = allowLockedClick && day.status === "LOCKED";
            const clickable = isAvailable || isLockedClickable;
            const isSelectedLocked = Boolean(
              selectedLockedDate && day.date === selectedLockedDate && day.status === "LOCKED",
            );
            const inRange = Boolean(
              !selectedLockedDate &&
                checkIn &&
                checkOut &&
                day.date >= checkIn &&
                (rangeInclusive ? day.date <= checkOut : day.date < checkOut),
            );
            const isEdge =
              !selectedLockedDate && (day.date === checkIn || day.date === checkOut);
            const [, mm, dd] = day.date.split("-");
            return (
              <button
                key={day.date}
                type="button"
                disabled={!clickable}
                aria-pressed={isSelectedLocked || isEdge}
                title={day.lockReason ? `Đã khóa: ${day.lockReason}` : undefined}
                onClick={() => {
                  if (isAvailable) onSelectDate?.(day.date);
                  else if (isLockedClickable) onSelectLockedDate?.(day.date);
                }}
                className={clsx(
                  "rounded-xl border px-2 py-2.5 text-center transition-all text-xs font-semibold",
                  isSelectedLocked
                    ? "bg-stone-700 text-[#f0d870] border-[#1c3d31] ring-2 ring-[#d4af37] font-bold shadow-sm cursor-pointer"
                    : isEdge
                      ? clsx(
                          "bg-[#1c3d31] text-[#f0d870] border-[#1c3d31] font-bold shadow-sm",
                          clickable && "cursor-pointer",
                        )
                      : inRange
                        ? clsx(
                            "bg-[#d4af37]/25 text-[#122a21] border-[#d4af37]",
                            clickable && "cursor-pointer",
                          )
                        : isLockedClickable
                          ? "bg-stone-200 text-stone-700 border-stone-300 hover:border-[#1c3d31] cursor-pointer"
                          : STATUS_STYLE[day.status],
                )}
              >
                {dd}/{mm}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
