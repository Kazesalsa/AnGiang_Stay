"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Calendar, Compass, MapPin, Search, Utensils } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Reveal } from "@/components/ui/Reveal";
import { api } from "@/lib/api";
import { FALLBACK_BLOGS } from "@/lib/fallback-data";
import { getBlogImage } from "@/lib/media";
import type { BlogPost } from "@/types/api";

const TRAVEL_TIPS = [
  {
    icon: Calendar,
    title: "Thời Điểm Lý Tưởng",
    body: "Tháng 2 (Tết Nguyên Đán), tháng 6 (Lễ hội Vía Bà Chúa Xứ) và mùa nước nổi tháng 9–11 khi rừng tràm Trà Sư xanh đẹp nhất.",
  },
  {
    icon: Compass,
    title: "Di Chuyển Giữa 4 Phân Khu",
    body: "Từ Châu Đốc đi Tịnh Biên ~25 km, sang Tri Tôn ~40 km. Thuê xe máy tại homestay giúp bạn linh hoạt săn hoàng hôn đồng thốt nốt.",
  },
  {
    icon: Utensils,
    title: "Đặc Sản Không Nên Bỏ Lỡ",
    body: "Bún cá Châu Đốc, gà đốt lá chúc Ô Thum, bò leo núi Tân Châu, bánh bò thốt nốt và cháo bò Tri Tôn.",
  },
];

export default function BlogListPage() {
  const [keyword, setKeyword] = useState("");
  const [blogs, setBlogs] = useState<BlogPost[]>(FALLBACK_BLOGS);

  useEffect(() => {
    let active = true;
    api.public
      .blogs({ keyword: keyword.trim() || undefined, page: 0, size: 12 })
      .then((res) => {
        if (active && res.content.length > 0) setBlogs(res.content);
        else if (active && keyword.trim()) setBlogs([]);
      })
      .catch(() => {
        if (!active) return;
        const kw = keyword.trim().toLowerCase();
        setBlogs(
          kw
            ? FALLBACK_BLOGS.filter(
                (b) =>
                  b.title.toLowerCase().includes(kw) ||
                  b.metaDesc.toLowerCase().includes(kw)
              )
            : FALLBACK_BLOGS
        );
      });
    return () => {
      active = false;
    };
  }, [keyword]);

  return (
    <>
      <SiteHeader />

      <section className="bg-[#1c3d31] pt-32 pb-14 px-4 text-center text-white">
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/10 text-[#f0d870] text-xs font-bold tracking-[0.16em] uppercase mb-3">
          <BookOpen className="w-3.5 h-3.5" />
          Cẩm nang du lịch chuẩn SEO
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">
          Cẩm Nang Khám Phá An Giang
        </h1>
        <p className="mt-3 text-sm sm:text-base text-white/80 max-w-2xl mx-auto">
          Lịch trình thực tế theo từng mùa lễ hội, cẩm nang ẩm thực và gợi ý Homestay bản địa ngay trong mỗi bài viết.
        </p>

        <div className="mt-7 max-w-md mx-auto relative">
          <Search className="w-4 h-4 text-[#6b7280] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm bài viết về Trà Sư, Núi Sam, Tà Pạ..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full pl-11 pr-4 py-3 rounded-full bg-white text-[#1c3d31] text-sm shadow-lg focus:outline-none"
          />
        </div>
      </section>

      <main className="flex-1 bg-[#f4efeb] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          {/* Blog Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {blogs.map((post, idx) => (
              <Reveal key={post.id} index={idx}>
                <article className="ag-card overflow-hidden flex flex-col h-full group">
                  <Link
                    href={`/blog/${post.slug}`}
                    className="block aspect-[16/10] overflow-hidden relative bg-[#1c3d31]/10"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getBlogImage(post.slug)}
                      alt={post.title}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-[#122a21]/80 text-[#f0d870] text-[11px] font-semibold backdrop-blur-sm">
                      {post.viewCount.toLocaleString("vi-VN")} lượt xem
                    </span>
                  </Link>
                  <div className="p-5 flex-1 flex flex-col">
                    <span className="text-[11px] font-semibold text-[#6b7280] mb-1.5">
                      Tác giả: {post.authorName}
                    </span>
                    <Link href={`/blog/${post.slug}`}>
                      <h2 className="font-serif text-lg font-bold text-[#1c3d31] group-hover:text-[#d4af37] transition-colors mb-2 line-clamp-2">
                        {post.title}
                      </h2>
                    </Link>
                    <p className="text-xs text-[#6b7280] leading-relaxed line-clamp-3 mb-4">
                      {post.metaDesc}
                    </p>
                    {post.recommendedHomestays.length > 0 && (
                      <div className="text-[11px] text-[#1c3d31] bg-[#f4efeb] px-3 py-1.5 rounded-lg mb-4 inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#d4af37] shrink-0" />
                        Gắn thẻ {post.recommendedHomestays.length} Homestay gợi ý
                      </div>
                    )}
                    <Link
                      href={`/blog/${post.slug}`}
                      className="mt-auto w-full ag-btn-forest py-2.5 text-xs flex items-center justify-center gap-1.5"
                    >
                      Đọc bài viết chi tiết <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>

          {/* Practical Tips Section */}
          <section>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1c3d31] text-center mb-8">
              Kinh Nghiệm Du Lịch An Giang Cần Biết
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {TRAVEL_TIPS.map((tip, idx) => (
                <Reveal key={tip.title} index={idx}>
                  <div className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm text-center space-y-3 h-full">
                    <span className="w-12 h-12 rounded-2xl bg-[#1c3d31] text-[#f0d870] inline-flex items-center justify-center">
                      <tip.icon className="w-6 h-6" />
                    </span>
                    <h3 className="font-serif text-lg font-bold text-[#1c3d31]">
                      {tip.title}
                    </h3>
                    <p className="text-xs text-[#6b7280] leading-relaxed">{tip.body}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
