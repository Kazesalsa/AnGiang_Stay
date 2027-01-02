"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Home, RefreshCw } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      console.error("[ThatSon Trails ErrorBoundary]", error);
    }
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col bg-[#f4efeb]">
      <SiteHeader solid />
      <main className="flex-1 pt-28 pb-16 px-4 flex items-center">
        <div className="max-w-2xl mx-auto w-full bg-white rounded-3xl p-8 sm:p-12 border border-black/5 shadow-sm text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold uppercase tracking-wider">
            <AlertTriangle className="w-4 h-4 text-amber-700" aria-hidden="true" />
            <span>Tạm thời gián đoạn kết nối</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#1c3d31]">
            Không thể tải trang vào lúc này
          </h1>
          <p className="text-sm sm:text-base text-[#4b5563] max-w-lg mx-auto leading-relaxed">
            Hệ thống ThatSon Trails đang tạm thời bận hoặc không nhận được phản hồi từ máy chủ dữ
            liệu. Bạn có thể thử tải lại ngay hoặc quay về trang chủ để tiếp tục khám phá An Giang.
          </p>

          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => reset()}
              className="ag-btn-gold px-6 py-2.5 text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" /> Thử tải lại trang
            </button>
            <Link
              href="/"
              className="ag-btn-forest px-6 py-2.5 text-sm inline-flex items-center gap-1.5"
            >
              <Home className="w-4 h-4" aria-hidden="true" /> Về trang chủ
            </Link>
            <Link
              href="/homestays"
              className="px-5 py-2.5 rounded-full border border-[#1c3d31]/20 text-sm font-semibold text-[#1c3d31] hover:bg-[#f4efeb] inline-flex items-center gap-1.5"
            >
              Danh sách Homestay <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
