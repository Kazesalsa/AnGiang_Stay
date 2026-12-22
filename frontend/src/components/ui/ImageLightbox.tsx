"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import { handleImageFallback } from "@/lib/media";

export type LightboxImage = { src: string; alt?: string } | string;

export interface ImageLightboxProps {
  images: LightboxImage[];
  index: number | null;
  onClose: () => void;
  onChangeIndex: (next: number) => void;
  title?: string;
}

const SWIPE_THRESHOLD_PX = 40;

export function ImageLightbox({
  images,
  index,
  onClose,
  onChangeIndex,
  title,
}: ImageLightboxProps) {
  const [mounted, setMounted] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const items = useMemo(
    () =>
      images.map((item, i) => {
        if (typeof item === "string") {
          return {
            src: item,
            alt: title ? `${title} - ảnh ${i + 1}` : `Ảnh ${i + 1}`,
            hasCustomAlt: false,
          };
        }
        return {
          src: item.src,
          alt: item.alt || (title ? `${title} - ảnh ${i + 1}` : `Ảnh ${i + 1}`),
          hasCustomAlt: Boolean(item.alt && item.alt !== title),
        };
      }),
    [images, title],
  );

  const count = items.length;
  const isOpen = index !== null && count > 0;
  const activeIndex = isOpen ? ((index % count) + count) % count : 0;

  const goPrev = useCallback(() => {
    if (count <= 1) return;
    onChangeIndex((activeIndex - 1 + count) % count);
  }, [activeIndex, count, onChangeIndex]);

  const goNext = useCallback(() => {
    if (count <= 1) return;
    onChangeIndex((activeIndex + 1) % count);
  }, [activeIndex, count, onChangeIndex]);

  useEffect(() => {
    setZoomed(false);
  }, [activeIndex, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose, goPrev, goNext]);

  useEffect(() => {
    if (!isOpen) return;
    activeThumbRef.current?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [activeIndex, isOpen]);

  if (!mounted || !isOpen) return null;

  const current = items[activeIndex];

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || count <= 1) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title ? `Xem ảnh: ${title}` : "Xem ảnh phóng to"}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[100] bg-black/92 backdrop-blur-md flex flex-col select-none"
    >
      {/* Top toolbar */}
      <div
        onClick={handleBackdropClick}
        className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 text-white shrink-0"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="px-3 py-1 rounded-full bg-white/12 border border-white/15 text-xs font-semibold tabular-nums shrink-0">
            {activeIndex + 1} / {count}
          </span>
          {title && (
            <h2 className="font-serif text-sm sm:text-base font-semibold text-white/95 truncate">
              {title}
            </h2>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            aria-label={zoomed ? "Thu nhỏ ảnh về 1x" : "Phóng to ảnh 1.75x"}
            aria-pressed={zoomed}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/12 hover:bg-white/22 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
            <span>{zoomed ? "1.75x" : "1x"}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình xem ảnh"
            className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/25 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main stage */}
      <div
        onClick={handleBackdropClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-14 py-2 overflow-hidden"
      >
        {count > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            aria-label="Ảnh trước"
            className="absolute left-2 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/55 hover:bg-black/80 border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        <div
          onClick={handleBackdropClick}
          className="w-full h-full flex items-center justify-center overflow-auto"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={`${activeIndex}-${current.src}`}
            src={current.src}
            alt={current.alt}
            onError={handleImageFallback}
            onClick={(e) => {
              e.stopPropagation();
              setZoomed((z) => !z);
            }}
            draggable={false}
            className={clsx(
              "max-h-[72vh] max-w-[92vw] sm:max-w-[82vw] object-contain rounded-lg shadow-2xl transition-transform duration-300 ease-out",
              zoomed ? "scale-[1.75] cursor-zoom-out" : "scale-100 cursor-zoom-in",
            )}
          />
        </div>

        {count > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            aria-label="Ảnh tiếp theo"
            className="absolute right-2 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/55 hover:bg-black/80 border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {current.hasCustomAlt && (
        <div
          onClick={handleBackdropClick}
          className="shrink-0 px-6 pb-2 text-center text-xs sm:text-sm text-white/80"
        >
          <p className="mx-auto max-w-2xl truncate">{current.alt}</p>
        </div>
      )}

      {/* Bottom thumbnail filmstrip */}
      {count > 1 && (
        <div
          onClick={handleBackdropClick}
          className="shrink-0 px-4 py-3 flex justify-center border-t border-white/10 bg-black/45"
        >
          <div className="flex items-center gap-2 overflow-x-auto max-w-full py-1 px-1">
            {items.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={`${idx}-${item.src}`}
                  ref={active ? activeThumbRef : null}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeIndex(idx);
                  }}
                  aria-label={`Chuyển đến ảnh ${idx + 1}`}
                  aria-current={active ? "true" : undefined}
                  className={clsx(
                    "relative w-14 h-10 sm:w-16 sm:h-11 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer",
                    active
                      ? "border-[#d4af37] ring-2 ring-[#d4af37]/45 opacity-100 scale-105"
                      : "border-transparent opacity-55 hover:opacity-90",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.src}
                    alt={item.alt}
                    loading="lazy"
                    onError={handleImageFallback}
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
