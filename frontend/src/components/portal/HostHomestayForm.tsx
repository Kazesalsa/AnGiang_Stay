"use client";

import React, { useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { ImageIcon, Loader2, MapPin, RotateCcw, Star, Upload, X, ZoomIn } from "lucide-react";
import { LeafletMap } from "@/components/map/LeafletMap";
import { Field, FieldGroup, INPUT_CLS, safeImageUrl } from "@/components/portal/PortalKit";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import { api } from "@/lib/api";
import type { HomestayInput, HomestaySummary, Zone, ZoneCode } from "@/types/api";

interface Props {
  zones: Zone[];
  initial?: HomestaySummary | null;
  submitting: boolean;
  onSubmit: (body: HomestayInput) => void;
  onCancel?: () => void;
}

const MAX_GALLERY = 12;
const MIN_PHOTOS = 5;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

const ZONE_AREA_HINTS: Record<ZoneCode, string> = {
  CHAU_DOC: "Khu vực Miếu Bà, TP. Châu Đốc",
  TINH_BIEN: "Rừng Tràm Trà Sư, Núi Cấm",
  TRI_TON: "Hồ Tà Pạ, cánh đồng Thốt Nốt",
  LONG_XUYEN: "Cù Lao Ông Hổ, TP. Long Xuyên",
};

const lines = (s: string) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, MAX_GALLERY);
const fixed = (n: number) => String(Number(n.toFixed(5)));

/** Form Tạo / Sửa Homestay: chọn phân khu trực quan, thả ghim bản đồ mini, upload nhiều ảnh từ máy. */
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
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const latNum = Number(f.lat);
  const lngNum = Number(f.lng);
  const mapCenter = useMemo<[number, number]>(
    () =>
      Number.isFinite(latNum) && Number.isFinite(lngNum)
        ? [latNum, lngNum]
        : [activeZone?.centerLat ?? 10.55, activeZone?.centerLng ?? 105.12],
    [latNum, lngNum, activeZone],
  );
  const pinMarkers = useMemo(
    () =>
      Number.isFinite(latNum) && Number.isFinite(lngNum)
        ? [
            {
              id: "host-pin",
              lat: latNum,
              lng: lngNum,
              title: f.name.trim() || "Vị trí Homestay",
              subtitle: f.address.trim() || activeZone?.name || "An Giang",
              type: "homestay" as const,
            },
          ]
        : [],
    [latNum, lngNum, f.name, f.address, activeZone?.name],
  );

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (!files.length) return;
    setUploadErr(null);
    const remaining = MAX_GALLERY - previews.length;
    if (remaining <= 0) {
      setUploadErr(`Đã đạt tối đa ${MAX_GALLERY} ảnh.`);
      return;
    }
    const batch = files.slice(0, remaining);
    for (const file of batch) {
      if (!ALLOWED_MIME.has(file.type)) {
        setUploadErr(`Tệp "${file.name}" không hợp lệ — chỉ chấp nhận ảnh JPG, PNG hoặc WebP.`);
        return;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        setUploadErr(`Tệp "${file.name}" vượt quá giới hạn 5MB.`);
        return;
      }
    }
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of batch) {
        const res = await api.host.uploadImage(file);
        if (res?.url) uploaded.push(res.url);
      }
      if (uploaded.length) {
        setF((p) => {
          const curThumb = p.thumbnailUrl.trim();
          const curGal = lines(p.gallery);
          const merged = Array.from(
            new Set([...(curThumb ? [curThumb] : []), ...curGal, ...uploaded]),
          ).slice(0, MAX_GALLERY);
          return {
            ...p,
            thumbnailUrl: curThumb || merged[0] || "",
            gallery: merged.join("\n"),
          };
        });
      }
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : "Tải ảnh lên thất bại.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const setAsCover = (url: string) => {
    setF((p) => {
      const merged = Array.from(new Set([url, ...lines(p.gallery)])).slice(0, MAX_GALLERY);
      return { ...p, thumbnailUrl: url, gallery: merged.join("\n") };
    });
  };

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
    if (submitting || uploading || invalidUrl) return;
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
                        "block text-[11px] mt-0.5",
                        selected ? "text-[#f0d870]/85" : "text-[#6b7280]",
                      )}
                    >
                      {ZONE_AREA_HINTS[z.code] ?? z.name}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </FieldGroup>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#374151]">Vị trí bản đồ (chạm để thả ghim)</span>
            <button
              type="button"
              onClick={resetZoneCenter}
              disabled={!activeZone}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f4efeb] text-[11px] font-semibold text-[#1c3d31] hover:bg-[#1c3d31] hover:text-[#f0d870] transition-colors cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3 h-3" /> Đặt lại tâm phân khu
            </button>
          </div>
          <div className="rounded-xl overflow-hidden border border-black/10">
            <LeafletMap
              markers={pinMarkers}
              center={mapCenter}
              zoom={13}
              onPickLocation={(lat, lng) =>
                setF((p) => ({ ...p, lat: fixed(lat), lng: fixed(lng) }))
              }
              className="w-full h-[200px]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Vĩ độ (Lat)">
              <input required type="number" step="0.00001" {...bind("lat")} className={INPUT_CLS} />
            </Field>
            <Field label="Kinh độ (Lng)">
              <input required type="number" step="0.00001" {...bind("lng")} className={INPUT_CLS} />
            </Field>
          </div>
        </div>

        <Field label="Địa chỉ cụ thể">
          <input
            type="text"
            maxLength={255}
            placeholder="Số nhà, đường, xã/phường, huyện"
            {...bind("address")}
            className={INPUT_CLS}
          />
        </Field>

        <Field label={`Mô tả (${f.description.trim().length}/30 ký tự tối thiểu)`}>
          <textarea
            rows={3}
            maxLength={5000}
            placeholder="Giới thiệu không gian, tiện ích, điểm nổi bật..."
            {...bind("description")}
            className={INPUT_CLS}
          />
        </Field>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#374151]">
              Hình ảnh Homestay ({previews.length}/{MIN_PHOTOS} tối thiểu, tối đa {MAX_GALLERY})
            </span>
            <button
              type="button"
              disabled={uploading || previews.length >= MAX_GALLERY}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1c3d31] text-[#f0d870] text-[11px] font-semibold hover:bg-[#122a21] cursor-pointer disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              {uploading ? "Đang tải..." : "Chọn ảnh từ máy"}
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => e.target.files && handleUploadFiles(e.target.files)}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files?.length) handleUploadFiles(e.dataTransfer.files);
            }}
            className={clsx(
              "rounded-xl border-2 border-dashed p-3 transition-colors",
              dragging
                ? "border-[#1c3d31] bg-[#f4efeb]"
                : "border-black/15 bg-[#faf8f5]/60",
            )}
          >
            {previews.length === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-4 flex flex-col items-center justify-center gap-1.5 text-[#6b7280] hover:text-[#1c3d31] cursor-pointer"
              >
                <ImageIcon className="w-6 h-6 text-[#d4af37]" />
                <span className="font-semibold">Kéo thả hoặc bấm để tải ảnh từ máy tính</span>
                <span className="text-[11px]">JPG, PNG, WebP • tối đa 5MB/ảnh</span>
              </button>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {previews.map((u, i) => {
                  const isCover = thumb === u;
                  return (
                    <div
                      key={`${u}-${i}`}
                      className={clsx(
                        "relative group rounded-lg overflow-hidden border bg-white",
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
                      {isCover ? (
                        <span className="pointer-events-none absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#1c3d31]/90 text-[#f0d870] text-[9px] font-bold">
                          Ảnh bìa
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAsCover(u)}
                          title="Đặt làm ảnh đại diện"
                          className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-white hover:bg-[#1c3d31] text-[9px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          <Star className="w-2.5 h-2.5" /> Ảnh bìa
                        </button>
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

          {uploadErr && <p className="text-rose-700 font-medium">{uploadErr}</p>}

          <details className="rounded-xl border border-black/10 bg-[#faf8f5] px-3 py-2">
            <summary className="cursor-pointer font-semibold text-[#1c3d31]">
              Hoặc dán URL ảnh thủ công
            </summary>
            <div className="space-y-2 mt-2">
              <Field label="Ảnh đại diện (URL)">
                <input
                  type="text"
                  placeholder="https://... hoặc /uploads/..."
                  {...bind("thumbnailUrl")}
                  className={INPUT_CLS}
                />
              </Field>
              <Field label="Bộ ảnh Gallery (mỗi dòng 1 URL)">
                <textarea
                  rows={2}
                  placeholder={"https://.../phong-1.jpg\nhttps://.../vuon.jpg"}
                  {...bind("gallery")}
                  className={`${INPUT_CLS} font-mono`}
                />
              </Field>
            </div>
          </details>
        </div>

        {invalidUrl && (
          <p className="text-rose-700 font-medium">
            Chỉ chấp nhận URL ảnh bắt đầu bằng http://, https:// hoặc /
          </p>
        )}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={submitting || uploading || invalidUrl}
            className="flex-1 ag-btn-gold py-2.5 text-xs cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? "Đang lưu..."
              : initial
                ? "Lưu thay đổi"
                : "Tạo bản nháp Homestay"}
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
