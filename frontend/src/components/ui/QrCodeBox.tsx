"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

interface QrCodeBoxProps {
  value: string;
  size?: number;
  label?: string;
}

export function QrCodeBox({ value, size = 196, label }: QrCodeBoxProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl(null);
      return;
    }

    // Nếu value đã là ảnh URL hoặc data URI sẵn thì hiển thị thẳng
    if (value.startsWith("data:image") || value.startsWith("http")) {
      setDataUrl(value);
      return;
    }

    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      color: { dark: "#122a21", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-xl bg-[#f4efeb] border border-dashed border-[#1c3d31]/20 flex items-center justify-center text-xs text-[#6b7280] text-center p-3"
      >
        Đang tạo mã QR...
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-2">
      <div className="p-2.5 bg-white rounded-2xl border border-[#1c3d31]/10 shadow-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={dataUrl}
          alt={label || "Mã QR xác thực"}
          width={size}
          height={size}
          className="rounded-lg block"
        />
      </div>
      {label && <span className="text-xs text-[#6b7280] font-medium">{label}</span>}
    </div>
  );
}
