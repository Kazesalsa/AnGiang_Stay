"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { DEFAULT_FALLBACK_IMAGE } from "@/lib/media";

interface SafeImageProps {
  src: string;
  alt: string;
  sizes?: string;
  className?: string;
  priority?: boolean;
  fetchPriority?: "high" | "low" | "auto";
  fill?: boolean;
  width?: number;
  height?: number;
  quality?: number;
}

/**
 * Wrapper quanh next/image tự động chuyển sang AVIF/WebP cho ảnh cục bộ (/images/...),
 * hỗ trợ fallback ảnh mặc định khi lỗi và tránh lỗi tối ưu với đường dẫn /uploads động.
 */
export function SafeImage({
  src,
  alt,
  sizes = "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw",
  className,
  priority = false,
  fetchPriority,
  fill = true,
  width,
  height,
  quality = 78,
}: SafeImageProps) {
  const [imgSrc, setImgSrc] = useState(src || DEFAULT_FALLBACK_IMAGE);

  useEffect(() => {
    setImgSrc(src || DEFAULT_FALLBACK_IMAGE);
  }, [src]);

  // Ảnh upload động qua backend proxy (/uploads/...) không nằm trong public/ của Next.js
  const unoptimized = imgSrc.startsWith("/uploads/");

  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill={fill}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      sizes={sizes}
      quality={quality}
      priority={priority}
      fetchPriority={fetchPriority}
      loading={priority ? undefined : "lazy"}
      unoptimized={unoptimized}
      onError={() => {
        if (imgSrc !== DEFAULT_FALLBACK_IMAGE) setImgSrc(DEFAULT_FALLBACK_IMAGE);
      }}
      className={className}
    />
  );
}
