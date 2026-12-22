"use client";

import React, { useState } from "react";
import clsx from "clsx";
import { BedDouble, Check, Info, Pencil, Plus, Trash2 } from "lucide-react";
import {
  chipBtnClass,
  Field,
  FieldGroup,
  INPUT_CLS,
  type useAction,
} from "@/components/portal/PortalKit";
import { api } from "@/lib/api";
import { formatVnd } from "@/lib/format";
import type { HomestayDetail, RoomItem } from "@/types/api";

type RtForm = {
  id?: number;
  name: string;
  basePrice: string;
  maxGuests: string;
  amenities: string;
};
type RoomForm = { roomTypeId: number; id?: number; roomCode: string; isActive: boolean };

const ICON_BTN = "p-1.5 rounded-lg hover:bg-[#f4efeb] cursor-pointer disabled:opacity-50";

const ROOM_TYPE_NAME_PRESETS = [
  "Phòng Đôi Tiêu Chuẩn",
  "Phòng Deluxe View Núi",
  "Bungalow Vườn Xoài",
  "Phòng Gia Đình",
  "Nhà Sàn Bản Địa",
] as const;

const PRICE_PRESETS = [
  { label: "450k", value: 450000 },
  { label: "650k", value: 650000 },
  { label: "850k", value: 850000 },
  { label: "1.2tr", value: 1200000 },
  { label: "1.6tr", value: 1600000 },
  { label: "2.2tr", value: 2200000 },
] as const;

const GUEST_PRESETS = [1, 2, 3, 4, 6, 8] as const;

const AMENITY_PRESETS = [
  "Wi-Fi",
  "Điều hòa",
  "Ban công",
  "View núi",
  "Bữa sáng",
  "Bãi đỗ xe",
  "Bếp riêng",
  "Máy nước nóng",
  "Hồ bơi",
  "Sân vườn",
  "BBQ",
] as const;

const ROOM_CODE_POOL = [
  "P101",
  "P102",
  "P201",
  "BG01",
  "VIP1",
  "P103",
  "P202",
  "P301",
  "BG02",
  "VIP2",
] as const;

const normAmenity = (s: string) => s.trim().toLowerCase().replace(/^wifi$/, "wi-fi");
const parseAmenities = (raw: string) =>
  raw
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

function suggestRoomCodes(existingRooms: RoomItem[], currentCode?: string): string[] {
  const used = new Set(
    existingRooms
      .map((r) => r.roomCode.trim().toUpperCase())
      .filter((c) => c && c !== currentCode?.trim().toUpperCase()),
  );
  const picks: string[] = [];
  for (const code of ROOM_CODE_POOL) {
    if (!used.has(code)) picks.push(code);
    if (picks.length >= 5) return picks;
  }
  for (let n = 104; picks.length < 5 && n < 200; n++) {
    const code = `P${n}`;
    if (!used.has(code) && !picks.includes(code)) picks.push(code);
  }
  return picks;
}

/** Panel quản lý Hạng phòng (RoomType) & Phòng vật lý (Room): chọn nút nhanh + CRUD đầy đủ. */
export function HostRoomPanel({
  detail,
  run,
  onChanged,
}: {
  detail: HomestayDetail;
  run: ReturnType<typeof useAction>["run"];
  onChanged: () => Promise<void>;
}) {
  const [rt, setRt] = useState<RtForm | null>(null);
  const [room, setRoom] = useState<RoomForm | null>(null);
  const [busy, setBusy] = useState(false);
  const totalRooms = detail.roomTypes.reduce((s, t) => s + t.rooms.length, 0);

  const exec = async (fn: () => Promise<unknown>, ok: string, fail: string) => {
    if (busy) return false;
    setBusy(true);
    const r = await run(fn, ok, fail);
    if (r.ok) await onChanged();
    setBusy(false);
    return r.ok;
  };

  const toggleAmenity = (chip: string) => {
    setRt((prev) => {
      if (!prev) return prev;
      const list = parseAmenities(prev.amenities);
      const target = normAmenity(chip);
      const exists = list.some((x) => normAmenity(x) === target);
      const next = exists ? list.filter((x) => normAmenity(x) !== target) : [...list, chip];
      return { ...prev, amenities: next.join(", ") };
    });
  };

  const saveRt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rt) return;
    const body = {
      name: rt.name.trim(),
      basePrice: Number(rt.basePrice),
      maxGuests: Number(rt.maxGuests),
      amenities: rt.amenities.trim(),
    };
    const ok = await exec(
      () =>
        rt.id ? api.host.updateRoomType(rt.id, body) : api.host.createRoomType(detail.id, body),
      rt.id ? "Đã cập nhật hạng phòng." : "Đã thêm hạng phòng. Hãy thêm ít nhất 1 phòng vật lý.",
      "Lưu hạng phòng thất bại.",
    );
    if (ok) setRt(null);
  };

  const saveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room) return;
    const body = { roomCode: room.roomCode.trim(), isActive: room.isActive };
    const ok = await exec(
      () =>
        room.id ? api.host.updateRoom(room.id, body) : api.host.createRoom(room.roomTypeId, body),
      room.id ? "Đã cập nhật phòng." : "Đã thêm phòng.",
      "Lưu phòng thất bại.",
    );
    if (ok) setRoom(null);
  };

  const confirmDel = (what: string, fn: () => Promise<unknown>, ok: string) =>
    window.confirm(`Xóa ${what}?`) && exec(fn, ok, `Không thể xóa ${what}.`);

  const activeAmenities = rt ? new Set(parseAmenities(rt.amenities).map(normAmenity)) : null;

  return (
    <div
      className="bg-white rounded-2xl p-5 border border-black/5 shadow-sm space-y-4"
      data-testid="room-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-serif text-lg font-bold text-[#1c3d31] flex items-center gap-2">
          <BedDouble className="w-5 h-5 text-[#d4af37]" /> Hạng phòng & Phòng — {detail.name}
        </h3>
        <button
          type="button"
          onClick={() => setRt({ name: "", basePrice: "650000", maxGuests: "2", amenities: "" })}
          className="ag-btn-forest px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Thêm hạng phòng
        </button>
      </div>
      {totalRooms === 0 && (
        <div className="flex gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {detail.roomTypes.length === 0
              ? "Bước tiếp theo: thêm ít nhất 1 hạng phòng và 1 phòng vật lý. Homestay chỉ hiển thị cho khách sau khi có phòng và được Admin duyệt."
              : "Hạng phòng đã có — hãy thêm ít nhất 1 phòng vật lý (mã phòng) để khách có thể đặt."}
          </span>
        </div>
      )}
      {rt && (
        <form
          onSubmit={saveRt}
          className="space-y-3.5 text-xs rounded-xl bg-[#faf8f5] border border-black/10 p-4"
        >
          <div className="space-y-1.5">
            <Field label="Tên hạng phòng">
              <input
                required
                value={rt.name}
                onChange={(e) => setRt({ ...rt, name: e.target.value })}
                placeholder="VD: Phòng Deluxe View Núi"
                className={`${INPUT_CLS} bg-white`}
              />
            </Field>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Gợi ý tên hạng phòng">
              {ROOM_TYPE_NAME_PRESETS.map((preset) => {
                const active = rt.name.trim() === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRt({ ...rt, name: preset })}
                    className={chipBtnClass(active)}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Field label="Giá gốc / đêm (VNĐ)">
                <input
                  required
                  type="number"
                  min={1}
                  value={rt.basePrice}
                  onChange={(e) => setRt({ ...rt, basePrice: e.target.value })}
                  className={`${INPUT_CLS} bg-white`}
                />
              </Field>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mức giá nhanh">
                {PRICE_PRESETS.map((p) => {
                  const active = Number(rt.basePrice) === p.value;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setRt({ ...rt, basePrice: String(p.value) })}
                      className={chipBtnClass(active)}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Field label="Sức chứa (khách)">
                <input
                  required
                  type="number"
                  min={1}
                  value={rt.maxGuests}
                  onChange={(e) => setRt({ ...rt, maxGuests: e.target.value })}
                  className={`${INPUT_CLS} bg-white`}
                />
              </Field>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn nhanh sức chứa">
                {GUEST_PRESETS.map((n) => {
                  const active = Number(rt.maxGuests) === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setRt({ ...rt, maxGuests: String(n) })}
                      className={chipBtnClass(active)}
                    >
                      {n} khách
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Field label="Tiện nghi">
              <input
                value={rt.amenities}
                onChange={(e) => setRt({ ...rt, amenities: e.target.value })}
                placeholder="Chọn nút bên dưới hoặc nhập thêm, cách nhau bởi dấu phẩy..."
                className={`${INPUT_CLS} bg-white`}
              />
            </Field>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn nhanh tiện nghi">
              {AMENITY_PRESETS.map((item) => {
                const active = activeAmenities?.has(normAmenity(item)) ?? false;
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleAmenity(item)}
                    className={chipBtnClass(active)}
                  >
                    {active && <Check className="w-3 h-3" />}
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="ag-btn-gold px-4 py-2 text-xs cursor-pointer disabled:opacity-60"
            >
              {rt.id ? "Lưu hạng phòng" : "Thêm hạng phòng"}
            </button>
            <button
              type="button"
              onClick={() => setRt(null)}
              className="px-4 py-2 rounded-full border border-black/15 font-semibold cursor-pointer bg-white hover:bg-[#f4efeb]"
            >
              Hủy
            </button>
          </div>
        </form>
      )}
      {detail.roomTypes.length === 0 && !rt && (
        <p className="text-xs text-[#6b7280] text-center py-4">Chưa có hạng phòng nào.</p>
      )}
      {detail.roomTypes.map((t) => {
        const suggestedCodes =
          room?.roomTypeId === t.id ? suggestRoomCodes(t.rooms, room.roomCode) : [];
        return (
          <div key={t.id} className="rounded-xl border border-black/10 p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-[#1c3d31]">{t.name}</div>
                <div className="text-xs text-[#6b7280] tabular-nums">
                  {formatVnd(t.basePrice)}/đêm · tối đa {t.maxGuests} khách
                  {t.amenities ? ` · ${t.amenities}` : ""}
                </div>
              </div>
              <div className="flex items-center gap-1 text-[#1c3d31]">
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Sửa hạng phòng ${t.name}`}
                  onClick={() =>
                    setRt({
                      id: t.id,
                      name: t.name,
                      basePrice: String(t.basePrice),
                      maxGuests: String(t.maxGuests),
                      amenities: t.amenities ?? "",
                    })
                  }
                  className={ICON_BTN}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Xóa hạng phòng ${t.name}`}
                  onClick={() =>
                    confirmDel(
                      `hạng phòng ${t.name}`,
                      () => api.host.deleteRoomType(t.id),
                      "Đã xóa hạng phòng.",
                    )
                  }
                  className={`${ICON_BTN} text-rose-700`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRoom({
                      roomTypeId: t.id,
                      roomCode: suggestRoomCodes(t.rooms)[0] ?? "",
                      isActive: true,
                    })
                  }
                  className="ml-1 px-3 py-1 rounded-full bg-[#f4efeb] text-xs font-semibold hover:bg-[#1c3d31] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Thêm phòng
                </button>
              </div>
            </div>
            {room?.roomTypeId === t.id && (
              <form
                onSubmit={saveRoom}
                className="space-y-3 text-xs rounded-xl bg-[#faf8f5] border border-black/10 p-3.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Field label="Mã phòng">
                      <input
                        required
                        value={room.roomCode}
                        onChange={(e) => setRoom({ ...room, roomCode: e.target.value })}
                        placeholder="VD: P101"
                        className={`${INPUT_CLS} font-mono bg-white`}
                      />
                    </Field>
                    <div
                      className="flex flex-wrap gap-1.5"
                      role="group"
                      aria-label="Gợi ý mã phòng chưa dùng"
                    >
                      {suggestedCodes.map((code) => {
                        const active = room.roomCode.trim().toUpperCase() === code;
                        return (
                          <button
                            key={code}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setRoom({ ...room, roomCode: code })}
                            className={`${chipBtnClass(active)} font-mono`}
                          >
                            {code}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <FieldGroup label="Trạng thái phòng">
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="group"
                      aria-label="Trạng thái phòng"
                    >
                      <button
                        type="button"
                        aria-pressed={room.isActive}
                        onClick={() => setRoom({ ...room, isActive: true })}
                        className={clsx(
                          "px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5",
                          room.isActive
                            ? "bg-emerald-700 text-white border-emerald-700 shadow-xs"
                            : "bg-white text-[#374151] border-black/15 hover:bg-emerald-50 hover:text-emerald-800",
                        )}
                      >
                        {room.isActive && <Check className="w-3.5 h-3.5" />}
                        Hoạt động
                      </button>
                      <button
                        type="button"
                        aria-pressed={!room.isActive}
                        onClick={() => setRoom({ ...room, isActive: false })}
                        className={clsx(
                          "px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5",
                          !room.isActive
                            ? "bg-stone-700 text-white border-stone-700 shadow-xs"
                            : "bg-white text-[#374151] border-black/15 hover:bg-stone-100",
                        )}
                      >
                        {!room.isActive && <Check className="w-3.5 h-3.5" />}
                        Tạm ngưng
                      </button>
                    </div>
                  </FieldGroup>
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="ag-btn-gold px-4 py-2 text-xs cursor-pointer disabled:opacity-60"
                  >
                    {room.id ? "Lưu phòng" : "Thêm phòng"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoom(null)}
                    className="px-4 py-2 rounded-full border border-black/15 font-semibold cursor-pointer bg-white hover:bg-[#f4efeb]"
                  >
                    Hủy
                  </button>
                </div>
              </form>
            )}
            {t.rooms.length === 0 ? (
              <p className="text-xs text-[#6b7280]">Chưa có phòng vật lý nào trong hạng phòng này.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {t.rooms.map((r) => (
                  <span
                    key={r.id}
                    className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full border border-black/10 text-xs"
                  >
                    <span className="font-mono font-bold text-[#1c3d31]">{r.roomCode}</span>
                    <span className={r.isActive ? "text-emerald-700" : "text-stone-500"}>
                      {r.isActive ? "Hoạt động" : "Tạm ngưng"}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Sửa phòng ${r.roomCode}`}
                      onClick={() =>
                        setRoom({
                          roomTypeId: t.id,
                          id: r.id,
                          roomCode: r.roomCode,
                          isActive: r.isActive,
                        })
                      }
                      className={ICON_BTN}
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Xóa phòng ${r.roomCode}`}
                      onClick={() =>
                        confirmDel(
                          `phòng ${r.roomCode}`,
                          () => api.host.deleteRoom(r.id),
                          "Đã xóa phòng.",
                        )
                      }
                      className={`${ICON_BTN} text-rose-700`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
