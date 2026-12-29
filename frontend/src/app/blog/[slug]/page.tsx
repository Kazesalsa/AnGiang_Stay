import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, MapPin, Star, User } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SafeImage } from "@/components/ui/SafeImage";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { formatVnd, jsonLd, toAbsoluteUrl } from "@/lib/format";
import { getBlogImage, getHomestayImage } from "@/lib/media";
import type { BlogPost } from "@/types/api";
import { BlogHomestayLink, CampaignLinkCopy } from "./CampaignLinkCopy";

type Props = { params: Promise<{ slug: string }> };

const fetchBlog = cache(async (slug: string): Promise<BlogPost | null> => {
  try {
    const res = await fetch(
      `${SERVER_API_BASE_URL}/api/v1/public/blogs/${encodeURIComponent(slug)}`,
      { cache: "no-store", signal: AbortSignal.timeout(3000) },
    );
    return res.ok ? (((await res.json())?.data as BlogPost | undefined) ?? null) : null;
  } catch {
    return null;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await fetchBlog((await params).slug);
  if (!post) return { title: "Không tìm thấy bài viết" };
  const url = toAbsoluteUrl(`/blog/${post.slug}`); // canonical sạch: không gắn utm_*
  const ogImage = toAbsoluteUrl(getBlogImage(post.slug, post.title));
  return {
    title: post.title,
    description: post.metaDesc,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.metaDesc,
      url,
      images: [{ url: ogImage, alt: post.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.metaDesc,
      images: [ogImage],
    },
  };
}

export default async function BlogDetailPage({ params }: Props) {
  const post = await fetchBlog((await params).slug);
  if (!post) notFound();
  const url = toAbsoluteUrl(`/blog/${post.slug}`);
  const imageUrl = toAbsoluteUrl(getBlogImage(post.slug, post.title));
  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: post.title,
      description: post.metaDesc,
      image: imageUrl,
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      datePublished: post.createdAt || "2026-01-01",
      author: { "@type": "Person", name: post.authorName },
      publisher: { "@type": "Organization", name: "ThatSon Trails" },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        ["Trang chủ", toAbsoluteUrl("/")],
        ["Cẩm nang", toAbsoluteUrl("/blog")],
        [post.title, url],
      ].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
    },
  ];
  const paragraphs = post.content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <>
      {schemas.map((data) => (
        <script
          key={data["@type"]}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
        />
      ))}
      <SiteHeader />
      <section className="relative h-[44vh] min-h-[320px] flex items-end bg-[#122a21] overflow-hidden">
        <SafeImage
          src={getBlogImage(post.slug, post.title)}
          alt={post.title}
          priority
          fetchPriority="high"
          sizes="100vw"
          className="object-cover"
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
          <CampaignLinkCopy slug={post.slug} />
          {post.recommendedHomestays.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                Homestay Gợi Ý Trong Hành Trình Này
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {post.recommendedHomestays.map((hs) => (
                  <BlogHomestayLink
                    key={hs.id}
                    href={`/homestays/${hs.slug}`}
                    blogSlug={post.slug}
                    homestayId={hs.id}
                    className="ag-card overflow-hidden flex items-center gap-4 p-3 group"
                  >
                    <div className="relative w-24 h-24 rounded-xl overflow-hidden shrink-0 bg-[#1c3d31]/10">
                      <SafeImage
                        src={getHomestayImage(hs)}
                        alt={hs.name}
                        sizes="96px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="inline-flex items-center gap-1 text-xs text-[#6b7280]">
                        <MapPin className="w-3 h-3 text-[#d4af37]" />
                        {hs.zoneName}
                      </span>
                      <h3 className="font-serif text-base font-bold text-[#1c3d31] group-hover:text-[#d4af37] transition-colors truncate">
                        {hs.name}
                      </h3>
                      {!!hs.minBasePrice && hs.minBasePrice > 0 && (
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
                  </BlogHomestayLink>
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
