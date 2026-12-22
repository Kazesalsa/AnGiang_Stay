"use client";

import React from "react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import {
  formatPaginationSummary,
  getVisiblePageNumbers,
  PAGE_SIZE_OPTIONS,
} from "@/lib/pagination";

interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  onPageChange: (nextPage: number) => void;
  onLimitChange?: (nextLimit: number) => void;
  className?: string;
  /** Khi truyền: "Đang hiển thị X–Y trên Z <nhãn>"; mặc định: "Hiển thị X–Y / Z kết quả" */
  summaryLabel?: string;
}

const BTN =
  "rounded-lg border border-black/10 text-[#1c3d31] hover:bg-[#f4efeb] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer";

export function Pagination({
  page,
  limit,
  total,
  onPageChange,
  onLimitChange,
  className,
  summaryLabel,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, limit)));
  const current = Math.max(1, Math.min(page, totalPages));
  const isFirst = current <= 1 || total === 0;
  const isLast = current >= totalPages || total === 0;
  const from = Math.min((current - 1) * limit + 1, total);
  const summary = summaryLabel
    ? `Đang hiển thị ${total > 0 ? `${from}–${Math.min(current * limit, total)}` : 0} trên ${total} ${summaryLabel}`
    : formatPaginationSummary(current, limit, total);

  const step = (
    aria: string,
    target: number,
    disabled: boolean,
    icon: React.ReactNode,
    text?: string,
    iconFirst = true,
  ) => (
    <button
      type="button"
      onClick={() => onPageChange(target)}
      disabled={disabled}
      aria-label={aria}
      title={text ? undefined : aria}
      className={clsx(
        BTN,
        text ? "inline-flex items-center gap-1 px-2.5 py-1.5 font-medium" : "p-1.5",
      )}
    >
      {iconFirst && icon}
      {text && <span className="hidden sm:inline">{text}</span>}
      {!iconFirst && icon}
    </button>
  );

  return (
    <div
      className={clsx(
        "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 bg-white rounded-2xl border border-black/5 shadow-sm text-xs",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3 text-[#6b7280]">
        <span className="font-medium text-[#1c3d31]">{summary}</span>
        {onLimitChange && (
          <label className="inline-flex items-center gap-1.5">
            <span>Hiển thị</span>
            <select
              aria-label="Số dòng mỗi trang"
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="rounded-lg border border-black/15 bg-white px-2 py-1 text-xs font-medium text-[#1c3d31] focus:outline-none focus:border-[#1c3d31]"
            >
              {PAGE_SIZE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} / trang
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <nav aria-label="Phân trang" className="flex items-center gap-1 flex-wrap">
        {step("Trang đầu", 1, isFirst, <ChevronsLeft className="w-3.5 h-3.5" />)}
        {step(
          "Trang trước",
          current - 1,
          isFirst,
          <ChevronLeft className="w-3.5 h-3.5" />,
          "Trước",
        )}
        {getVisiblePageNumbers(current, totalPages).map((item, idx) =>
          item === "ellipsis" ? (
            <span key={`e-${idx}`} className="px-2 py-1 text-[#6b7280] select-none">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === current ? "page" : undefined}
              className={clsx(
                "min-w-[30px] h-[30px] px-2 rounded-lg font-semibold transition-colors cursor-pointer",
                item === current
                  ? "bg-[#1c3d31] text-[#f0d870] shadow-sm"
                  : "border border-black/10 text-[#1c3d31] hover:bg-[#f4efeb]",
              )}
            >
              {item}
            </button>
          ),
        )}
        {step(
          "Trang sau",
          current + 1,
          isLast,
          <ChevronRight className="w-3.5 h-3.5" />,
          "Sau",
          false,
        )}
        {step("Trang cuối", totalPages, isLast, <ChevronsRight className="w-3.5 h-3.5" />)}
      </nav>
    </div>
  );
}
