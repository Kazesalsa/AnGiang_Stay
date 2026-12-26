"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { AlertCircle, Search, X } from "lucide-react";
import { ApiError } from "@/lib/api";

export type Feedback = { type: "ok" | "err"; text: string; auth?: boolean };
export const INPUT_CLS = "w-full rounded-xl border border-black/15 px-3 py-2";
export const PAYOUT_TYPE_LABELS: Record<string, string> = {
  COMPLETED_STAY: "Lưu trú hoàn tất",
  CANCELLATION_RETAINED: "Giữ lại do hủy đơn",
};
/** Chỉ cho phép ảnh http(s):// hoặc đường dẫn nội bộ "/..." (chặn javascript:, data:, //host). */
export const safeImageUrl = (u?: string | null): string =>
  u && /^(https?:\/\/|\/(?![/\\]))/i.test(u.trim()) ? u.trim() : "";

export function useAction() {
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const run = useCallback(
    async <T,>(fn: () => Promise<T>, ok: string | ((r: T) => string), fail: string) => {
      setFeedback(null);
      try {
        const res = await fn();
        setFeedback({ type: "ok", text: typeof ok === "function" ? ok(res) : ok });
        return { ok: true as const, res };
      } catch (err) {
        const isApi = err instanceof ApiError;
        setFeedback({
          type: "err",
          text: isApi ? err.message : fail,
          auth: isApi && err.status === 401,
        });
        return { ok: false as const, res: undefined };
      }
    },
    [],
  );
  return { feedback, setFeedback, run };
}

export function FeedbackBanner({
  feedback,
  onClose,
  loginHref = "/login",
}: {
  feedback: Feedback | null;
  onClose: () => void;
  loginHref?: string;
}) {
  if (!feedback) return null;
  return (
    <div
      role={feedback.type === "err" ? "alert" : "status"}
      className={clsx(
        "mb-5 p-4 rounded-xl text-xs font-medium border flex items-center justify-between gap-3",
        feedback.type === "ok"
          ? "bg-emerald-50 border-emerald-200 text-emerald-900"
          : "bg-rose-50 border-rose-200 text-rose-800",
      )}
    >
      <span className="flex flex-wrap items-center gap-2">
        {feedback.text}
        {feedback.auth && (
          <Link href={loginHref} className="underline font-bold">
            Đăng nhập lại
          </Link>
        )}
      </span>
      <button
        type="button"
        onClick={onClose}
        className="opacity-60 hover:opacity-100 cursor-pointer"
        aria-label="Đóng thông báo"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="bg-white rounded-2xl border border-black/10 divide-y divide-black/5 overflow-hidden">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="p-4 flex items-center justify-between gap-4 animate-pulse">
          <div className="space-y-2 flex-1">
            <div className="h-4 w-48 rounded bg-black/10" />
            <div className="h-3 w-72 rounded bg-black/5" />
          </div>
          <div className="h-8 w-24 rounded-full bg-black/10 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function SegTabs({
  options,
  value,
  onChange,
}: {
  options: { key: string; label: string }[];
  value: string;
  onChange: (k: string) => void;
}) {
  return (
    <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#f4efeb]">
      {options.map((o) => (
        <button
          key={o.label}
          type="button"
          onClick={() => onChange(o.key)}
          className={clsx(
            "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums",
            value === o.key ? "bg-[#1c3d31] text-[#f0d870]" : "text-[#374151] hover:text-[#1c3d31]",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  className = "flex-1 min-w-0 sm:min-w-[220px]",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={clsx("relative", className)}>
      <Search className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-black/15 pl-9 pr-8 py-2 text-xs focus:outline-none focus:border-[#1c3d31]"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#1c3d31] cursor-pointer"
          aria-label="Xóa từ khóa"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export interface Column<T> {
  head: string;
  right?: boolean;
  cell: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  empty,
  rowKey,
  dense,
  className,
  rowClass,
  onRowClick,
}: {
  columns: Column<T>[];
  rows: T[];
  empty: string;
  rowKey?: (row: T) => string | number;
  dense?: boolean;
  className?: string;
  rowClass?: (row: T) => string;
  onRowClick?: (row: T) => void;
}) {
  const pad = dense ? "px-2.5 py-1.5" : "px-4 py-3";
  return (
    <div className={className ?? "bg-white rounded-2xl border border-black/10 overflow-x-auto"}>
      <table className="w-full text-xs text-left tabular-nums">
        <thead
          className={clsx("bg-[#f4efeb] text-[#1c3d31]", dense ? "sticky top-0" : "font-semibold")}
        >
          <tr>
            {columns.map((c) => (
              <th
                key={c.head}
                className={clsx(dense ? "px-2.5 py-2" : pad, c.right && "text-right")}
              >
                {c.head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-black/5">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center text-[#6b7280]">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((r, i) => (
              <tr
                key={rowKey ? rowKey(r) : ((r as { id: number }).id ?? i)}
                onClick={onRowClick && (() => onRowClick(r))}
                className={clsx("hover:bg-[#faf8f5] transition-colors", rowClass?.(r))}
              >
                {columns.map((c) => (
                  <td key={c.head} className={clsx(pad, c.right && "text-right")}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={clsx("block", className)}>
      <span className="font-semibold text-[#374151] block mb-1">{label}</span>
      {children}
    </label>
  );
}

/** Nhóm trường dạng div (dùng cho tập nút bấm để tránh lồng nhiều button bên trong <label>). */
export function FieldGroup({
  label,
  action,
  children,
  className,
}: {
  label: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("block", className)}>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="font-semibold text-[#374151]">{label}</span>
        {action}
      </div>
      {children}
    </div>
  );
}

/** Style chuẩn cho nút chọn nhanh dạng chip/pill trong Portal. */
export const chipBtnClass = (active: boolean) =>
  clsx(
    "px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1",
    active
      ? "bg-[#1c3d31] text-[#f0d870] border-[#1c3d31] shadow-xs"
      : "bg-[#f4efeb] text-[#1c3d31] border-black/10 hover:border-[#1c3d31]/40 hover:bg-[#ebe4dd]",
  );

export function GuardCard({
  title,
  text,
  links,
}: {
  title: string;
  text: string;
  links: { href: string; label: string; primary?: boolean }[];
}) {
  return (
    <div className="bg-white rounded-3xl p-8 max-w-md mx-auto mt-8 text-center space-y-4 shadow-lg">
      <AlertCircle className="w-10 h-10 text-[#d4af37] mx-auto" />
      <h1 className="font-serif text-2xl font-bold text-[#1c3d31]">{title}</h1>
      <p className="text-xs text-[#6b7280]">{text}</p>
      <div className="flex flex-wrap justify-center gap-3">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={clsx(l.primary ? "ag-btn-gold" : "ag-btn-forest", "px-5 py-2.5 text-xs")}
          >
            {l.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
