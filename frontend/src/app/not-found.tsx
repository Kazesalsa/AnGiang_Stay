import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, Home, MapPin } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ALL_ZONE_SEO_PROFILES } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Không tìm thấy trang (404)",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f4efeb]">
      <SiteHeader solid />
      <main className="flex-1 pt-28 pb-16 px-4 flex items-center">
        <div className="max-w-3xl mx-auto w-full bg-white rounded-3xl p-8 sm:p-12 border border-black/5 shadow-sm text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#1c3d31]/10 text-[#1c3d31] text-xs font-bold uppercase tracking-wider">
            <Compass className="w-4 h-4 text-[#d4af37]" />
            <span>404 — Không tìm thấy trang</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#1c3d31]">
            Đường dẫn bạn tìm không còn tồn tại
          </h1>
          <p className="text-sm sm:text-base text-[#6b7280] max-w-xl mx-auto">
            Hãy quay lại trang chủ ThatSon Trails hoặc khám phá danh sách homestay, cẩm nang du lịch
            và 4 phân khu nổi bật của An Giang bên dưới.
          </p>

          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <Link
              href="/"
              className="ag-btn-forest px-6 py-2.5 text-sm inline-flex items-center gap-1.5"
            >
              <Home className="w-4 h-4" /> Về trang chủ
            </Link>
            <Link
              href="/homestays"
              className="ag-btn-gold px-6 py-2.5 text-sm inline-flex items-center gap-1.5"
            >
              Xem tất cả Homestay <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/blog"
              className="px-5 py-2.5 rounded-full border border-[#1c3d31]/20 text-sm font-semibold text-[#1c3d31] hover:bg-[#f4efeb]"
            >
              Cẩm nang du lịch
            </Link>
          </div>

          <div className="pt-6 border-t border-black/5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#6b7280] mb-3">
              Khám phá nhanh 4 phân khu An Giang
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              {ALL_ZONE_SEO_PROFILES.map((z) => (
                <Link
                  key={z.slug}
                  href={`/khu-vuc/${z.slug}`}
                  className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#f4efeb]/70 hover:bg-[#1c3d31] hover:text-white text-sm font-semibold text-[#1c3d31] transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#d4af37] shrink-0" />
                    {z.name}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
