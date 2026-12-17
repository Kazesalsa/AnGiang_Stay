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
  /** 1-based current page */
  page: number;
  /** Items per page */
  limit: number;
  /** Total records */
  total: number;
  onPageChange: (nextPage: number) => void;
  onLimitChange?: (nextLimit: number) => void;
  className?: string;
}

export function Pagination({
  page,
  limit,
  total,
  onPageChange,
  onLimitChange,
  className,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, limit)));
  const currentPage = Math.max(1, Math.min(page, totalPages));
  const visiblePages = getVisiblePageNumbers(currentPage, totalPages);
  const isFirst = currentPage <= 1 || total === 0;
  const isLast = currentPage >= totalPages || total === 0;

  return (
    <div
      className={clsx(
        "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 bg-white rounded-2xl border border-black/5 shadow-sm text-xs",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-3 text-[#6b7280]">
        <span className="font-medium text-[#1c3d31]">
          {formatPaginationSummary(currentPage, limit, total)}
        </span>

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
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={isFirst}
          aria-label="Trang đầu"
          title="Trang đầu"
          className="p-1.5 rounded-lg border border-black/10 text-[#1c3d31] hover:bg-[#f4efeb] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronsLeft className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={isFirst}
          aria-label="Trang trước"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-black/10 text-[#1c3d31] font-medium hover:bg-[#f4efeb] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Trước</span>
        </button>

        {visiblePages.map((item, idx) =>
          item === "ellipsis" ? (
            <span key={`e-${idx}`} className="px-2 py-1 text-[#6b7280] select-none">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              disabled={total === 0}
              aria-current={item === currentPage ? "page" : undefined}
              className={clsx(
                "min-w-[30px] h-[30px] px-2 rounded-lg font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed",
                item === currentPage
                  ? "bg-[#1c3d31] text-[#f0d870] shadow-sm"
                  : "border border-black/10 text-[#1c3d31] hover:bg-[#f4efeb]"
              )}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={isLast}
          aria-label="Trang sau"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-black/10 text-[#1c3d31] font-medium hover:bg-[#f4efeb] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <span className="hidden sm:inline">Sau</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={isLast}
          aria-label="Trang cuối"
          title="Trang cuối"
          className="p-1.5 rounded-lg border border-black/10 text-[#1c3d31] hover:bg-[#f4efeb] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronsRight className="w-3.5 h-3.5" />
        </button>
      </nav>
    </div>
  );
}
