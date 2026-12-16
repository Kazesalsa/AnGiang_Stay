import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye, MapPin, Star, User } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { FALLBACK_BLOGS, FALLBACK_HOMESTAYS } from "@/lib/fallback-data";
import { formatVnd } from "@/lib/format";
import { getBlogImage, getHomestayImage } from "@/lib/media";
import type { BlogPost, HomestaySummary } from "@/types/api";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8080").replace(
  "://localhost",
  "://127.0.0.1"
);
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

const fetchBlog = cache(async (slug: string): Promise<BlogPost | null> => {
  try {
    const res = await fetch(
      `${API_URL}/api/v1/public/blogs/${encodeURIComponent(slug)}`,
      { cache: "no-store", signal: AbortSignal.timeout(1200) }
    );
    if (res.ok) {
      const json = await res.json();
      if (json?.data) return json.data as BlogPost;
    }
  } catch {
    // fallback
  }
  return FALLBACK_BLOGS.find((b) => b.slug === slug) || FALLBACK_BLOGS[0] || null;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await fetchBlog(slug);
  if (!post) return { title: "Không tìm thấy bài viết" };
  return {
    title: post.title,
    description: post.metaDesc,
    openGraph: {
      type: "article",
      title: post.title,
      description: post.metaDesc,
      url: `${SITE_URL}/blog/${post.slug}`,
      images: [{ url: getBlogImage(post.slug) }],
    },
  };
}

const fetchHomestayPriceMap = cache(async (): Promise<Map<number, number>> => {
  const map = new Map<number, number>();
  try {
    const res = await fetch(`${API_URL}/api/v1/public/homestays?page=0&size=100`, {
      cache: "no-store",
      signal: AbortSignal.timeout(1200),
    });
    if (res.ok) {
      const json = await res.json();
      const items = (json?.data?.content || []) as HomestaySummary[];
      items.forEach((h) => {
        if (h.minBasePrice != null && h.minBasePrice > 0) {
          map.set(h.id, h.minBasePrice);
        }
      });
      if (map.size > 0) return map;
    }
  } catch {
    // fallback
  }
  FALLBACK_HOMESTAYS.forEach((h) => {
    if (h.minBasePrice != null && h.minBasePrice > 0) {
      map.set(h.id, h.minBasePrice);
    }
  });
  return map;
});

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [post, priceMap] = await Promise.all([fetchBlog(slug), fetchHomestayPriceMap()]);
  if (!post) notFound();

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.metaDesc,
    image: getBlogImage(post.slug),
    author: { "@type": "Person", name: post.authorName },
    publisher: { "@type": "Organization", name: "AnGiangStay" },
  };

  const paragraphs = post.content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <SiteHeader />

      {/* Article Hero */}
      <section className="relative h-[46vh] min-h-[340px] flex items-end bg-[#122a21] overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={getBlogImage(post.slug)}
          alt={post.title}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#122a21] via-[#122a21]/55 to-black/30" />
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pb-10 w-full text-white">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-xs text-[#f0d870] hover:underline mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại Cẩm nang du lịch
          </Link>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white leading-tight">
            {post.title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-white/80">
            <span className="inline-flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#f0d870]" />
              {post.authorName}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#f0d870]" />
              {post.viewCount.toLocaleString("vi-VN")} lượt đọc
            </span>
          </div>
        </div>
      </section>

      <main className="flex-1 bg-[#f4efeb] py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-10">
          <article className="bg-white rounded-2xl p-6 sm:p-10 border border-black/5 shadow-sm space-y-5">
            <p className="text-base font-medium text-[#1c3d31] bg-[#f4efeb] p-4 rounded-xl border-l-4 border-[#d4af37]">
              {post.metaDesc}
            </p>
            <div className="space-y-4 text-sm sm:text-base text-[#2c2c2c] leading-relaxed">
              {paragraphs.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
          </article>

          {/* Internal SEO Homestay Cards tagged in this article */}
          {post.recommendedHomestays.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                Homestay Gợi Ý Trong Hành Trình Này
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {post.recommendedHomestays.map((hs) => {
                  const displayPrice = hs.minBasePrice ?? priceMap.get(hs.id) ?? null;
                  return (
                  <Link
                    key={hs.id}
                    href={`/homestays/${hs.slug}?utm_source=seo_blog&utm_campaign=${encodeURIComponent(post.slug)}`}
                    className="ag-card overflow-hidden flex items-center gap-4 p-3 group"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getHomestayImage(hs.slug)}
                      alt={hs.name}
                      className="w-24 h-24 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#6b7280]">
                        <MapPin className="w-3 h-3 text-[#d4af37]" />
                        {hs.zoneName}
                      </span>
                      <h3 className="font-serif text-base font-bold text-[#1c3d31] group-hover:text-[#d4af37] transition-colors truncate">
                        {hs.name}
                      </h3>
                      {displayPrice != null && displayPrice > 0 && (
                        <p className="text-xs font-bold text-[#1c3d31] mt-1">
                          Từ {formatVnd(displayPrice)}
                          <span className="font-normal text-[#6b7280]"> / đêm</span>
                        </p>
                      )}
                      <div className="flex items-center justify-between mt-2 text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#1c3d31]">
                          <Star className="w-3.5 h-3.5 fill-[#d4af37] text-[#d4af37]" />
                          {Number(hs.avgRating || 0).toFixed(1)} ({hs.reviewCount})
                        </span>
                        <span className="px-3 py-1 rounded-full bg-[#1c3d31] text-[#f0d870] font-semibold inline-flex items-center gap-1 group-hover:bg-[#122a21] transition-colors">
                          Xem phòng <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
