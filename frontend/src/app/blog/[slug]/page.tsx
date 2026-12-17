import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, MapPin, Star, User } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { formatVnd } from "@/lib/format";
import { getBlogImage, getHomestayImage } from "@/lib/media";
import type { BlogPost } from "@/types/api";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

const fetchBlog = cache(async (slug: string): Promise<BlogPost | null> => {
  try {
    const res = await fetch(
      `${SERVER_API_BASE_URL}/api/v1/public/blogs/${encodeURIComponent(slug)}`,
      { cache: "no-store", signal: AbortSignal.timeout(3000) }
    );
    if (res.ok) {
      const json = await res.json();
      if (json?.data) return json.data as BlogPost;
    }
  } catch {
    return null;
  }
  return null;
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

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await fetchBlog(slug);
  if (!post) notFound();

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.metaDesc,
    image: getBlogImage(post.slug, post.title),
    author: { "@type": "Person", name: post.authorName },
    publisher: { "@type": "Organization", name: "ThatSon Trails" },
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
      <section className="relative h-[44vh] min-h-[320px] flex items-end bg-[#122a21] overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={getBlogImage(post.slug, post.title)}
          alt={post.title}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#122a21] via-[#122a21]/55 to-black/30" />
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pb-10 w-full text-white">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-xs text-[#f0d870] hover:underline mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại Cẩm nang
          </Link>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white leading-tight">
            {post.title}
          </h1>
          <div className="mt-3 flex items-center gap-2 text-xs text-white/80">
            <User className="w-3.5 h-3.5 text-[#f0d870]" />
            <span>{post.authorName}</span>
          </div>
        </div>
      </section>

      <main className="flex-1 bg-[#f4efeb] py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-10">
          <article className="bg-white rounded-2xl p-6 sm:p-10 border border-black/5 shadow-sm space-y-5">
            <p className="text-base font-medium text-[#1c3d31] bg-[#f4efeb] p-4 rounded-xl border border-[#1c3d31]/15">
              {post.metaDesc}
            </p>
            <div className="space-y-4 text-sm sm:text-base text-[#2c2c2c] leading-relaxed">
              {paragraphs.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
          </article>

          {/* Recommended Homestay Cards tagged in this article */}
          {post.recommendedHomestays.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                Homestay Gợi Ý Trong Hành Trình Này
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {post.recommendedHomestays.map((hs) => (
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
                      <span className="inline-flex items-center gap-1 text-xs text-[#6b7280]">
                        <MapPin className="w-3 h-3 text-[#d4af37]" />
                        {hs.zoneName}
                      </span>
                      <h3 className="font-serif text-base font-bold text-[#1c3d31] group-hover:text-[#d4af37] transition-colors truncate">
                        {hs.name}
                      </h3>
                      {hs.minBasePrice != null && hs.minBasePrice > 0 && (
                        <p className="text-xs font-bold text-[#1c3d31] mt-1">
                          Từ {formatVnd(hs.minBasePrice)}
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
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
