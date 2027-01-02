"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, MapPin, Search } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Reveal } from "@/components/ui/Reveal";
import { SafeImage } from "@/components/ui/SafeImage";
import { safeImageUrl } from "@/components/portal/PortalKit";
import { api } from "@/lib/api";
import { getBlogImage } from "@/lib/media";
import { ALL_ZONE_SEO_PROFILES } from "@/lib/seo";
import type { BlogPost } from "@/types/api";

export function BlogListClient({ initialBlogs = [] }: { initialBlogs?: BlogPost[] }) {
  const [keyword, setKeyword] = useState("");
  const [blogs, setBlogs] = useState<BlogPost[]>(initialBlogs);
  const hasInitial = initialBlogs.length > 0;
  const [loading, setLoading] = useState(!hasInitial);
  const skippedFirstRef = useRef(false);

  useEffect(() => {
    if (!skippedFirstRef.current && hasInitial && !keyword.trim()) {
      skippedFirstRef.current = true;
      return;
    }
    skippedFirstRef.current = true;
    let active = true;
    setLoading(true);
    api.public
      .blogs({ keyword: keyword.trim() || undefined, page: 0, size: 12 })
      .then((res) => active && setBlogs(res.content))
      .catch(() => active && setBlogs([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [keyword, hasInitial]);

  return (
    <>
      <SiteHeader />
      <section className="bg-[#1c3d31] pt-32 pb-12 px-4 text-center text-white">
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">
          Cẩm Nang Khám Phá An Giang
        </h1>
        <div className="mt-6 max-w-md mx-auto relative">
          <Search className="w-4 h-4 text-[#4b5563] absolute left-4 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            aria-label="Tìm kiếm bài viết cẩm nang du lịch"
            placeholder="Tìm bài viết về Trà Sư, Núi Sam, Tà Pạ..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full pl-11 pr-4 py-3 rounded-full bg-white text-[#1c3d31] text-sm shadow-lg focus:outline-none"
          />
        </div>
      </section>
      <main className="flex-1 bg-[#f4efeb] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="py-20 flex flex-col items-center gap-3 text-[#1c3d31]">
              <Loader2 className="w-8 h-8 animate-spin" />
              <span className="text-sm font-medium">Đang tải bài viết...</span>
            </div>
          ) : blogs.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-black/5 shadow-sm">
              <p className="font-serif text-xl font-bold text-[#1c3d31]">
                Không tìm thấy bài viết phù hợp
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {blogs.map((post, idx) => (
                <Reveal key={post.id} index={idx}>
                  <article className="ag-card overflow-hidden flex flex-col h-full group">
                    <Link
                      href={`/blog/${post.slug}`}
                      className="block aspect-[16/10] overflow-hidden relative bg-[#1c3d31]/10"
                    >
                      <SafeImage
                        src={safeImageUrl(post.coverImageUrl) || getBlogImage(post.slug, post.title)}
                        alt={post.title}
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </Link>
                    <div className="p-5 flex-1 flex flex-col">
                      <Link href={`/blog/${post.slug}`}>
                        <h2 className="font-serif text-lg font-bold text-[#1c3d31] group-hover:text-[#d4af37] transition-colors mb-2 line-clamp-2">
                          {post.title}
                        </h2>
                      </Link>
                      <p className="text-sm text-[#4b5563] leading-relaxed line-clamp-3 mb-5">
                        {post.metaDesc}
                      </p>
                      <Link
                        href={`/blog/${post.slug}`}
                        className="mt-auto w-full ag-btn-forest py-2.5 text-xs flex items-center justify-center gap-1.5"
                      >
                        Đọc bài viết <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          )}

          <section
            aria-label="Cẩm nang 4 phân khu An Giang"
            className="mt-14 pt-10 border-t border-black/10 space-y-4"
          >
            <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
              Cẩm Nang & Homestay Theo Phân Khu An Giang
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {ALL_ZONE_SEO_PROFILES.map((z) => (
                <Link
                  key={z.slug}
                  href={`/khu-vuc/${z.slug}`}
                  className="bg-white rounded-2xl p-4 border border-black/5 shadow-xs hover:border-[#1c3d31]/30 transition-all flex items-center justify-between gap-2"
                >
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-[#1c3d31]">
                    <MapPin className="w-4 h-4 text-[#d4af37] shrink-0" />
                    {z.name}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#1c3d31] shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
