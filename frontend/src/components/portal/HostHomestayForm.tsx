"use client";

import React, { useState } from "react";
import clsx from "clsx";
import { ImageIcon, MapPin, RotateCcw, X, ZoomIn } from "lucide-react";
import { Field, FieldGroup, INPUT_CLS, safeImageUrl } from "@/components/portal/PortalKit";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import type { HomestayInput, HomestaySummary, Zone } from "@/types/api";

interface Props {
  zones: Zone[];
  initial?: HomestaySummary | null;
  submitting: boolean;
  onSubmit: (body: HomestayInput) => void;
  onCancel?: () => void;
}

const MAX_GALLERY = 12;
const lines = (s: string) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, MAX_GALLERY);
const fixed = (n: number) => String(Number(n.toFixed(4)));

/** Form Tạo / Sửa Homestay: chọn phân khu bằng thẻ nút, ảnh URL + xem ảnh phóng to. */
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
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const bind = (k: keyof typeof f) => ({
    value: f[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setF((p) => ({ ...p, [k]: e.target.value })),
  });

  const activeZone = zones.find((x) => String(x.id) === f.zoneId) ?? z0;
  const selectZone = (z: Zone) =>
    setF((p) => ({
      ...p,
      zoneId: String(z.id),
      lat: fixed(z.centerLat),
      lng: fixed(z.centerLng),
    }));
  const resetZoneCenter = () => {
    if (!activeZone) return;
    setF((p) => ({
      ...p,
      lat: fixed(activeZone.centerLat),
      lng: fixed(activeZone.centerLng),
    }));
  };

  const thumb = f.thumbnailUrl.trim();
  const gallery = lines(f.gallery);
  const invalidUrl = [thumb, ...gallery].some((u) => u && !safeImageUrl(u));
  const previews = Array.from(new Set([thumb, ...gallery].map(safeImageUrl).filter(Boolean)));

  const removePreviewPhoto = (url: string) => {
    setF((p) => {
      const nextGallery = lines(p.gallery).filter((x) => x !== url);
      const nextThumb = p.thumbnailUrl.trim() === url ? (nextGallery[0] ?? "") : p.thumbnailUrl;
      return { ...p, thumbnailUrl: nextThumb, gallery: nextGallery.join("\n") };
    });
    setLightboxIdx(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || invalidUrl) return;
    onSubmit({
      zoneId: Number(f.zoneId || activeZone?.id),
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
    <>
      <form onSubmit={submit} className="space-y-3.5 text-xs">
        <Field label="Tên Homestay">
          <input
            required
            type="text"
            placeholder="VD: Vườn Xoài Thất Sơn Homestay"
            {...bind("name")}
            className={INPUT_CLS}
          />
        </Field>

        <FieldGroup label="Phân khu">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="group" aria-label="Phân khu">
            {zones.map((z) => {
              const selected = String(z.id) === String(f.zoneId || activeZone?.id);
              return (
                <button
                  key={z.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectZone(z)}
                  className={clsx(
                    "text-left rounded-xl border px-3 py-2.5 transition-all cursor-pointer flex items-start gap-2",
                    selected
                      ? "bg-[#1c3d31] text-[#f0d870] border-[#1c3d31] shadow-sm"
                      : "bg-[#faf8f5] text-[#1c3d31] border-black/10 hover:border-[#1c3d31]/40 hover:bg-[#f4efeb]",
                  )}
                >
                  <MapPin
                    className={clsx(
                      "w-3.5 h-3.5 mt-0.5 shrink-0",
                      selected ? "text-[#f0d870]" : "text-[#d4af37]",
                    )}
                  />
                  <span className="min-w-0 leading-snug">
                    <span className="block font-semibold">{z.name}</span>
                    <span
                      className={clsx(
                        "block text-[10px] font-mono mt-0.5",
                        selected ? "text-[#f0d870]/80" : "text-[#6b7280]",
                      )}
                    >
                      {z.centerLat.toFixed(3)}, {z.centerLng.toFixed(3)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </FieldGroup>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#374151]">Tọa độ GPS</span>
            <button
              type="button"
              onClick={resetZoneCenter}
              disabled={!activeZone}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f4efeb] text-[11px] font-semibold text-[#1c3d31] hover:bg-[#1c3d31] hover:text-[#f0d870] transition-colors cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3 h-3" /> Đặt lại tâm phân khu
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Vĩ độ (Lat)">
              <input required type="number" step="0.0001" {...bind("lat")} className={INPUT_CLS} />
            </Field>
            <Field label="Kinh độ (Lng)">
              <input required type="number" step="0.0001" {...bind("lng")} className={INPUT_CLS} />
            </Field>
          </div>
        </div>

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

        <div className="space-y-2.5">
          <Field label="Ảnh đại diện (URL)">
            <input
              type="text"
              placeholder="https://... hoặc /images/..."
              {...bind("thumbnailUrl")}
              className={INPUT_CLS}
            />
          </Field>
          <Field label="Bộ ảnh Gallery">
            <textarea
              rows={3}
              placeholder={"https://.../phong-1.jpg\nhttps://.../vuon.jpg"}
              {...bind("gallery")}
              className={`${INPUT_CLS} font-mono`}
            />
          </Field>
        </div>

        {invalidUrl && (
          <p className="text-rose-700 font-medium">
            Chỉ chấp nhận URL ảnh bắt đầu bằng http://, https:// hoặc /
          </p>
        )}

        <div className="rounded-xl border border-dashed border-black/15 p-2.5">
          <div className="flex items-center justify-between gap-2 text-[#6b7280] mb-1.5">
            <span className="inline-flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" /> Xem trước ({previews.length} ảnh)
            </span>
          </div>
          {previews.length === 0 ? (
            <p className="text-[11px] text-[#6b7280] py-2 text-center">Chưa chọn ảnh nào.</p>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {previews.map((u, i) => {
                const isCover = thumb === u;
                return (
                  <div
                    key={`${u}-${i}`}
                    className={clsx(
                      "relative group rounded-lg overflow-hidden border",
                      isCover ? "border-[#d4af37] ring-1 ring-[#d4af37]" : "border-black/10",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxIdx(i)}
                      aria-label={`Xem phóng to ${isCover ? "Ảnh bìa" : `Ảnh ${i + 1}`}`}
                      className="block w-full aspect-square relative cursor-pointer overflow-hidden"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={u}
                        alt={isCover ? "Ảnh bìa" : `Ảnh ${i + 1}`}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.style.opacity = "0.2";
                        }}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                        <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                      </span>
                    </button>
                    {isCover && (
                      <span className="pointer-events-none absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#1c3d31]/90 text-[#f0d870] text-[9px] font-bold">
                        Ảnh bìa
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removePreviewPhoto(u)}
                      aria-label={`Xóa ảnh ${i + 1}`}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white hover:bg-rose-600 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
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

      <ImageLightbox
        images={previews.map((src, idx) => ({
          src,
          alt: thumb === src ? "Ảnh bìa" : `Ảnh ${idx + 1}`,
        }))}
        index={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={setLightboxIdx}
        title={f.name.trim() || "Xem trước ảnh Homestay"}
      />
    </>
  );
}
