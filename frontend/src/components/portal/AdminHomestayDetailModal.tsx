"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Star,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { safeImageUrl } from "@/components/portal/PortalKit";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import { ApprovalStatusBadge } from "@/components/ui/StatusBadge";
import { api } from "@/lib/api";
import { buildGoogleMapsUrl, formatVnd } from "@/lib/format";
import { handleImageFallback } from "@/lib/media";
import type { ApprovalStatus, HomestayDetail } from "@/types/api";

export function AdminHomestayDetailModal({
  homestayId,
  busy,
  onClose,
  onApprove,
}: {
  homestayId: number | null;
  busy: boolean;
  onClose: () => void;
  onApprove: (id: number, status: ApprovalStatus) => Promise<void>;
}) {
  const [detail, setDetail] = useState<HomestayDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    if (homestayId == null) {
      setDetail(null);
      setErr(null);
      setLightboxIdx(null);
      return;
    }
    let active = true;
    setLoading(true);
    setErr(null);
    setLightboxIdx(null);
    api.admin
      .homestayDetail(homestayId)
      .then((d) => {
        if (active) setDetail(d);
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : "Không tải được chi tiết Homestay.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [homestayId]);

  const images = useMemo(() => {
    if (!detail) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    const push = (u?: string | null) => {
      const safe = safeImageUrl(u);
      if (safe && !seen.has(safe)) {
        seen.add(safe);
        out.push(safe);
      }
    };
    push(detail.thumbnailUrl);
    for (const g of detail.galleryUrls ?? []) push(g);
    return out;
  }, [detail]);

  if (homestayId == null) return null;

  const activeRoomsCount = detail
    ? detail.roomTypes.reduce((sum, rt) => sum + rt.rooms.filter((r) => r.isActive).length, 0)
    : 0;
  const checks = detail
    ? [
        { label: "Tên Homestay & phân khu", ok: Boolean(detail.name?.trim() && detail.zoneName) },
        { label: "Địa chỉ cụ thể", ok: Boolean(detail.address?.trim()) },
        {
          label: `Mô tả (tối thiểu 30 ký tự, hiện có ${(detail.description ?? "").trim().length})`,
          ok: (detail.description ?? "").trim().length >= 30,
        },
        {
          label: `Ảnh thực tế không trùng (tối thiểu 5 ảnh, hiện có ${images.length}/5)`,
          ok: images.length >= 5,
        },
        {
          label: `Hạng phòng & phòng hoạt động (hiện có ${detail.roomTypes.length} hạng, ${activeRoomsCount} phòng)`,
          ok: detail.roomTypes.length >= 1 && activeRoomsCount >= 1,
        },
      ]
    : [];
  const allReady = checks.length > 0 && checks.every((c) => c.ok);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Chi tiết hồ sơ Homestay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-black/10 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-black/10 bg-[#1c3d31] text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-bold text-[#f0d870] truncate">
              {detail ? detail.name : "Chi tiết hồ sơ Homestay"}
            </h2>
            {detail && (
              <div className="text-xs text-white/80 flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#f0d870]" />
                  {detail.zoneName}
                </span>
                <span>Chủ nhà: {detail.hostName}</span>
                <span className="inline-flex items-center gap-1">
                  <Star className="w-3 h-3 text-[#f0d870]" />
                  {Number(detail.avgRating || 0).toFixed(1)} ({detail.reviewCount} đánh giá)
                </span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {detail && <ApprovalStatusBadge status={detail.approvalStatus} />}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6 text-sm">
          {loading ? (
            <div className="py-16 flex flex-col items-center gap-2 text-[#1c3d31]">
              <Loader2 className="w-7 h-7 animate-spin" />
              <span className="text-xs font-medium">Đang tải hồ sơ Homestay...</span>
            </div>
          ) : err ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              {err}
            </div>
          ) : detail ? (
            <>
              {/* Điều kiện duyệt */}
              <div
                className={`rounded-xl p-4 border text-xs space-y-2 ${allReady ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-amber-50 border-amber-200 text-amber-900"}`}
              >
                <div className="font-bold flex items-center gap-1.5">
                  {allReady ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-700" />
                  )}
                  <span>
                    {allReady
                      ? "Đủ điều kiện kiểm duyệt theo quy chuẩn hệ thống"
                      : "Chưa đủ điều kiện duyệt — xem các mục còn thiếu"}
                  </span>
                </div>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {checks.map((c) => (
                    <li key={c.label} className="flex items-start gap-1.5">
                      {c.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <span>{c.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Ảnh */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#1c3d31] flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-[#d4af37]" />
                  Ảnh đại diện & Thư viện ({images.length} ảnh)
                </h3>
                {images.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-black/20 bg-stone-50 p-6 text-center text-xs text-[#6b7280]">
                    Chủ nhà chưa tải lên ảnh thực tế nào.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                    {images.map((src, idx) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setLightboxIdx(idx)}
                        className="relative aspect-[4/3] rounded-xl overflow-hidden border border-black/10 group cursor-pointer bg-stone-100"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={`${detail.name} — Ảnh ${idx + 1}`}
                          onError={handleImageFallback}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        {idx === 0 && (
                          <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#122a21]/85 text-[#f0d870] text-[10px] font-bold">
                            Ảnh bìa
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* Thông tin cơ bản & vị trí */}
              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#faf8f5] border border-black/5 p-4 space-y-2 text-xs">
                  <div className="font-bold text-[#1c3d31]">Địa chỉ & Vị trí GPS</div>
                  <p className="text-[#374151]">{detail.address || "Chưa cập nhật địa chỉ."}</p>
                  <div className="flex flex-wrap items-center gap-3 text-[#6b7280] tabular-nums">
                    <span>
                      Lat/Lng: {Number(detail.lat).toFixed(6)}, {Number(detail.lng).toFixed(6)}
                    </span>
                    <a
                      href={buildGoogleMapsUrl(detail.lat, detail.lng, detail.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#1c3d31] hover:text-[#b88924]"
                    >
                      Mở Google Maps <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="pt-2 border-t border-black/5 text-[11px] text-[#6b7280]">
                    Lưu ý: Hệ thống hiện chưa lưu tệp giấy phép kinh doanh — vui lòng đối chiếu thông
                    tin chủ nhà, địa chỉ, tọa độ và ảnh thực tế trước khi duyệt.
                  </div>
                </div>
                <div className="rounded-xl bg-[#faf8f5] border border-black/5 p-4 space-y-2 text-xs">
                  <div className="font-bold text-[#1c3d31]">Mô tả cơ sở lưu trú</div>
                  <p className="text-[#374151] leading-relaxed whitespace-pre-line">
                    {detail.description || "Chưa có mô tả."}
                  </p>
                </div>
              </section>

              {/* Hạng phòng & phòng vật lý */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#1c3d31] flex items-center gap-1.5">
                  <BedDouble className="w-3.5 h-3.5 text-[#d4af37]" />
                  Hạng phòng & Phòng vật lý ({detail.roomTypes.length} hạng, {activeRoomsCount} phòng
                  hoạt động)
                </h3>
                {detail.roomTypes.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-black/20 bg-stone-50 p-6 text-center text-xs text-[#6b7280]">
                    Chủ nhà chưa tạo hạng phòng nào.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {detail.roomTypes.map((rt) => (
                      <div
                        key={rt.id}
                        className="rounded-xl border border-black/10 bg-white p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-bold text-[#1c3d31] text-sm">{rt.name}</div>
                          <div className="flex items-center gap-3 text-xs tabular-nums">
                            <span className="inline-flex items-center gap-1 text-[#4b5563]">
                              <Users className="w-3.5 h-3.5 text-[#d4af37]" />
                              Tối đa {rt.maxGuests} khách
                            </span>
                            <strong className="text-[#1c3d31]">{formatVnd(rt.basePrice)}/đêm</strong>
                          </div>
                        </div>
                        {rt.amenities && (
                          <p className="text-xs text-[#6b7280]">Tiện nghi: {rt.amenities}</p>
                        )}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {rt.rooms.length === 0 ? (
                            <span className="text-xs text-rose-700">Chưa có phòng vật lý</span>
                          ) : (
                            rt.rooms.map((r) => (
                              <span
                                key={r.id}
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold font-mono ${r.isActive ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-600 line-through"}`}
                              >
                                {r.roomCode}
                                {!r.isActive ? " (tạm ngưng)" : ""}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>

        <div className="px-5 py-3.5 border-t border-black/10 bg-[#faf8f5] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {detail?.approvalStatus === "APPROVED" && (
              <Link
                href={`/homestays/${detail.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1c3d31] hover:text-[#b88924]"
              >
                Mở trang công khai <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-black/15 text-xs font-semibold text-[#374151] hover:bg-white cursor-pointer"
            >
              Đóng
            </button>
            {detail && detail.approvalStatus !== "REJECTED" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onApprove(detail.id, "REJECTED")}
                className="px-4 py-2 rounded-full border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <XCircle className="w-3.5 h-3.5" /> Từ chối
              </button>
            )}
            {detail && detail.approvalStatus !== "APPROVED" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onApprove(detail.id, "APPROVED")}
                className="ag-btn-forest px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt ngay
              </button>
            )}
          </div>
        </div>
      </div>

      {images.length > 0 && (
        <ImageLightbox
          images={images.map((src, i) => ({
            src,
            alt: `${detail?.name ?? "Homestay"} — Ảnh ${i + 1}`,
          }))}
          index={lightboxIdx}
          onChangeIndex={setLightboxIdx}
          onClose={() => setLightboxIdx(null)}
          title={detail?.name}
        />
      )}
    </div>
  );
}
