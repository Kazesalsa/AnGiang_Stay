"use client";

import React, { useRef } from "react";
import clsx from "clsx";
import { Calendar } from "lucide-react";
import { formatDateVi } from "@/lib/format";

interface DateFieldViProps {
  id?: string;
  label?: string;
  ariaLabel?: string;
  value: string;
  min?: string;
  max?: string;
  placeholder?: string;
  onChange: (nextIsoDate: string) => void;
  variant?: "hero" | "filter" | "card";
  className?: string;
}

/** Ô chọn ngày cố định định dạng dd/mm/yyyy, mở lịch trình duyệt khi nhấn. */
export function DateFieldVi({
  id,
  label,
  ariaLabel,
  value,
  min,
  max,
  placeholder = "dd/mm/yyyy",
  onChange,
  variant = "filter",
  className,
}: DateFieldViProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const hero = variant === "hero";
  const formatted = value ? formatDateVi(value) : "";

  const openPicker = () => {
    const el = inputRef.current;
    if (!el) return;
    try {
      if (typeof el.showPicker === "function") return el.showPicker();
    } catch {
      /* fallback focus */
    }
    el.focus();
  };

  return (
    <div className={clsx(hero ? "relative" : "w-full", className)}>
      {label && (
        <label
          htmlFor={id}
          onClick={openPicker}
          className={clsx(
            "flex items-center gap-1 text-xs font-bold uppercase tracking-wider cursor-pointer",
            hero ? "text-[#4b5563]" : "text-[#1c3d31] mb-1",
          )}
        >
          <Calendar className="w-3.5 h-3.5 text-[#1c3d31]" />
          {label}
        </label>
      )}
      <div
        onClick={openPicker}
        className={clsx(
          "relative flex items-center justify-between cursor-pointer",
          hero
            ? "mt-0.5 py-0.5"
            : "w-full rounded-xl border px-3 py-2 text-sm transition-colors focus-within:border-[#1c3d31] focus-within:ring-2 focus-within:ring-[#1c3d31]/15",
          !hero &&
            (variant === "filter" ? "bg-[#f4efeb]/70 border-black/10" : "bg-white border-black/15"),
        )}
      >
        <span
          className={clsx(
            hero ? "text-sm font-semibold" : "truncate font-medium",
            "select-none",
            formatted ? "text-[#1c3d31]" : "text-[#4b5563]",
          )}
        >
          {formatted || placeholder}
        </span>
        {!hero && <Calendar className="w-3.5 h-3.5 text-[#4b5563] shrink-0 ml-2" aria-hidden="true" />}
        <input
          ref={inputRef}
          id={id}
          type="date"
          aria-label={ariaLabel || label}
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="sr-only"
        />
      </div>
    </div>
  );
}
