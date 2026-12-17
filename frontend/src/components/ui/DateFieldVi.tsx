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

/**
 * Ô chọn ngày hiển thị cố định định dạng Việt Nam dd/mm/yyyy trên mọi hệ điều hành/trình duyệt,
 * đồng thời giữ lịch chọn ngày tự nhiên của trình duyệt (hỗ trợ cả desktop & mobile).
 */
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

  const openPicker = () => {
    const el = inputRef.current;
    if (!el) return;
    if (typeof el.showPicker === "function") {
      try {
        el.showPicker();
        return;
      } catch {
        // fallback focus
      }
    }
    el.focus();
  };

  const formatted = value ? formatDateVi(value) : "";

  if (variant === "hero") {
    return (
      <div className={clsx("relative", className)}>
        {label && (
          <label
            htmlFor={id}
            onClick={openPicker}
            className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#6b7280] cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-[#1c3d31]" />
            {label}
          </label>
        )}
        <div
          onClick={openPicker}
          className="relative mt-0.5 flex items-center justify-between cursor-pointer py-0.5"
        >
          <span
            className={clsx(
              "text-sm font-semibold select-none",
              formatted ? "text-[#1c3d31]" : "text-[#6b7280]"
            )}
          >
            {formatted || placeholder}
          </span>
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

  return (
    <div className={clsx("w-full", className)}>
      {label && (
        <label
          htmlFor={id}
          onClick={openPicker}
          className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#1c3d31] mb-1 cursor-pointer"
        >
          <Calendar className="w-3.5 h-3.5 text-[#1c3d31]" />
          {label}
        </label>
      )}
      <div
        onClick={openPicker}
        className={clsx(
          "relative w-full rounded-xl border flex items-center justify-between px-3 py-2 text-sm transition-colors cursor-pointer focus-within:border-[#1c3d31] focus-within:ring-2 focus-within:ring-[#1c3d31]/15",
          variant === "filter"
            ? "bg-[#f4efeb]/70 border-black/10"
            : "bg-white border-black/15"
        )}
      >
        <span
          className={clsx(
            "truncate font-medium select-none",
            formatted ? "text-[#1c3d31]" : "text-[#6b7280]"
          )}
        >
          {formatted || placeholder}
        </span>
        <Calendar className="w-3.5 h-3.5 text-[#6b7280] shrink-0 ml-2" />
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
