"use client";

import React, { useState } from "react";
import { ImageIcon } from "lucide-react";
import { Field, INPUT_CLS, safeImageUrl } from "@/components/portal/PortalKit";
import type { HomestayInput, HomestaySummary, Zone } from "@/types/api";

interface Props {
  zones: Zone[];
  initial?: HomestaySummary | null;
  submitting: boolean;
  onSubmit: (body: HomestayInput) => void;
  onCancel?: () => void;
}
const lines = (s: string) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 12);
const fixed = (n: number) => String(Number(n.toFixed(4)));

/** Form Tạo / Sửa Homestay: đổi phân khu tự điền Lat/Lng (vẫn sửa tay được), ảnh có xem trước. */
export function HomestayForm({ zones, initial, submitting, onSubmit, onCancel }: Props) {
  const z0 = zones.find((z) => z.id === initial?.zoneId) ?? zones[0];
  const [f, setF] = useState({
    name: initial?.name ?? "",
    zoneId: String(z0?.id ?? ""),
    lat: String(initial?.lat ?? (z0 ? fixed(z0.centerLat) : "")),
    lng: String(initial?.lng ?? (z0 ? fixed(z0.centerLng) : "")),
    address: initial?.address ?? "",
    description: initial?.description ?? "",
    thumbnailUrl: initial?.thumbnailUrl ?? "",
    gallery: (initial?.galleryUrls ?? []).join("\n"),
  });
  const bind = (k: keyof typeof f) => ({
    value: f[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setF((p) => ({ ...p, [k]: e.target.value })),
  });
  const changeZone = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const z = zones.find((x) => String(x.id) === e.target.value);
    setF((p) => ({
      ...p,
      zoneId: e.target.value,
      ...(z ? { lat: fixed(z.centerLat), lng: fixed(z.centerLng) } : {}),
    }));
  };
  const thumb = f.thumbnailUrl.trim(),
    gallery = lines(f.gallery);
  const invalidUrl = [thumb, ...gallery].some((u) => u && !safeImageUrl(u));
  const previews = [thumb, ...gallery].map(safeImageUrl).filter(Boolean);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || invalidUrl) return;
    onSubmit({
      zoneId: Number(f.zoneId),
      name: f.name.trim(),
      lat: Number(f.lat),
      lng: Number(f.lng),
      address: f.address.trim(),
      description: f.description.trim(),
      thumbnailUrl: thumb,
      galleryUrls: gallery,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-3 text-xs">
      <Field label="Tên Homestay">
        <input
          required
          type="text"
          placeholder="VD: Vườn Xoài Thất Sơn Homestay"
          {...bind("name")}
          className={INPUT_CLS}
        />
      </Field>
      <Field label="Phân khu">
        <select required value={f.zoneId} onChange={changeZone} className={INPUT_CLS}>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.id}. {z.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Vĩ độ (Lat)">
          <input required type="number" step="0.0001" {...bind("lat")} className={INPUT_CLS} />
        </Field>
        <Field label="Kinh độ (Lng)">
          <input required type="number" step="0.0001" {...bind("lng")} className={INPUT_CLS} />
        </Field>
      </div>
      <p className="-mt-1 text-[#6b7280]">
        Tọa độ tự điền theo tâm phân khu, bạn có thể chỉnh lại theo vị trí thực tế.
      </p>
      <Field label="Địa chỉ">
        <input
          type="text"
          maxLength={255}
          placeholder="Số nhà, đường, xã/phường, huyện"
          {...bind("address")}
          className={INPUT_CLS}
        />
      </Field>
      <Field label="Mô tả">
        <textarea
          rows={3}
          maxLength={5000}
          placeholder="Giới thiệu không gian, tiện ích, điểm nổi bật..."
          {...bind("description")}
          className={INPUT_CLS}
        />
      </Field>
      <Field label="Ảnh đại diện (URL)">
        <input
          type="text"
          placeholder="https://... hoặc /images/..."
          {...bind("thumbnailUrl")}
          className={INPUT_CLS}
        />
      </Field>
      <Field label="Bộ ảnh Gallery (mỗi dòng một URL, tối đa 12)">
        <textarea
          rows={3}
          placeholder={"https://.../phong-1.jpg\nhttps://.../vuon.jpg"}
          {...bind("gallery")}
          className={`${INPUT_CLS} font-mono`}
        />
      </Field>
      {invalidUrl && (
        <p className="text-rose-700 font-medium">
          Chỉ chấp nhận URL ảnh bắt đầu bằng http://, https:// hoặc /
        </p>
      )}
      <div className="rounded-xl border border-dashed border-black/15 p-2.5">
        <div className="flex items-center gap-1.5 text-[#6b7280] mb-1.5">
          <ImageIcon className="w-3.5 h-3.5" /> Xem trước ({previews.length} ảnh)
        </div>
        {previews.length > 0 && (
          <div className="grid grid-cols-4 gap-1.5">
            {previews.map((u, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${u}-${i}`}
                src={u}
                alt={i === 0 && thumb ? "Ảnh đại diện" : `Ảnh ${i + 1}`}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.opacity = "0.2";
                }}
                className="aspect-square w-full rounded-lg object-cover border border-black/10"
              />
            ))}
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={submitting || invalidUrl}
          className="flex-1 ag-btn-gold py-2.5 text-xs cursor-pointer disabled:opacity-60"
        >
          {submitting ? "Đang gửi..." : initial ? "Lưu thay đổi" : "Gửi duyệt Homestay mới"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-full border border-black/15 font-semibold text-[#1c3d31] hover:bg-[#f4efeb] cursor-pointer"
          >
            Hủy
          </button>
        )}
      </div>
    </form>
  );
}
