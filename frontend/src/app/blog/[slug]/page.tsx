import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Compass, MapPin, Star, User } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SafeImage } from "@/components/ui/SafeImage";
import { formatVnd, jsonLd, toAbsoluteUrl } from "@/lib/format";
import { getBlogImage, getHomestayImage } from "@/lib/media";
import { fetchPublicApi, type PublicFetchResult } from "@/lib/server-fetch";
import {
  ALL_ZONE_SEO_PROFILES,
  BRAND_NAME,
  buildBlogArticleJsonLd,
  buildBreadcrumbJsonLd,
  getKnownImageSize,
  matchZoneForBlog,
  toVnIsoDateTime,
} from "@/lib/seo";
import type { BlogPost, PageResponse } from "@/types/api";
import { BlogHomestayLink, CampaignLinkCopy } from "./CampaignLinkCopy";

type Props = { params: Promise<{ slug: string }> };

const fetchBlog = cache(
  (slug: string): Promise<PublicFetchResult<BlogPost>> =>
    fetchPublicApi<BlogPost>(`/api/v1/public/blogs/${encodeURIComponent(slug)}`, {
      revalidateSec: 120,
      timeoutMs: 8000,
    }),
);

async function fetchAllBlogs(): Promise<BlogPost[]> {
  const res = await fetchPublicApi<PageResponse<BlogPost>>("/api/v1/public/blogs?page=0&size=20", {
    revalidateSec: 120,
    timeoutMs: 8000,
  });
  return res.data?.content ?? [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const blogRes = await fetchBlog(slug);
  let post = blogRes.data;
  if (!post && !blogRes.notFound) {
    const all = await fetchAllBlogs();
    post = all.find((b) => b.slug === slug) ?? null;
  }
  if (!post) return { title: "Không tìm thấy bài viết" };
  const url = toAbsoluteUrl(`/blog/${post.slug}`); // canonical sạch: không gắn utm_*
  const rawImage = getBlogImage(post.slug, post.title);
  const ogImage = toAbsoluteUrl(rawImage);
  const ogImageSize = getKnownImageSize(rawImage);
  const zone = matchZoneForBlog(post);
  return {
    title: post.title.length > 55 ? { absolute: post.title } : post.title,
    description: post.metaDesc,
    keywords: [
      post.title,
      ...(zone ? [zone.shortName, `homestay ${zone.shortName}`] : []),
      "du lịch An Giang",
      "ThatSon Trails",
    ],
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      locale: "vi_VN",
      siteName: BRAND_NAME,
      title: post.title,
      description: post.metaDesc,
      url,
      publishedTime: toVnIsoDateTime(post.createdAt, "2026-01-01T00:00:00+07:00"),
      authors: [post.authorName || BRAND_NAME],
      images: [{ url: ogImage, ...(ogImageSize ?? {}), alt: post.title }],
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
  const slug = (await params).slug;
  const [blogRes, allBlogs] = await Promise.all([fetchBlog(slug), fetchAllBlogs()]);
  const post =
    blogRes.data ?? (!blogRes.notFound ? (allBlogs.find((b) => b.slug === slug) ?? null) : null);
  if (!post) {
    if (blogRes.notFound) notFound();
    throw new Error(`Tạm thời không tải được bài viết "${slug}" từ máy chủ`);
  }

  const relatedPosts = allBlogs.filter((b) => b.slug !== post.slug).slice(0, 3);
  const matchedZone = matchZoneForBlog(post);

  const schemas = [
    buildBlogArticleJsonLd(post),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Cẩm nang", path: "/blog" },
      { name: post.title, path: `/blog/${post.slug}` },
    ]),
  ];

  const paragraphs = post.content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <>
      {schemas.map((data, idx) => (
        <script
          key={`${data["@type"]}-${idx}`}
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
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-white/80">
            <span className="inline-flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#f0d870]" />
              <span>{post.authorName}</span>
            </span>
            {matchedZone && (
              <Link
                href={`/khu-vuc/${matchedZone.slug}`}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-[#d4af37] hover:text-[#122a21] text-[#f0d870] font-semibold transition-colors"
              >
                <MapPin className="w-3 h-3" /> {matchedZone.name}
              </Link>
            )}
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

          {matchedZone ? (
            <section className="bg-[#1c3d31] text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#f0d870]">
                  <Compass className="w-3.5 h-3.5" /> Cẩm nang phân khu
                </span>
                <h2 className="font-serif text-xl font-bold text-white">
                  Khám phá trọn bộ {matchedZone.name}
                </h2>
                <p className="text-xs sm:text-sm text-white/80">
                  Xem toàn bộ homestay, điểm tham quan GPS, trải nghiệm bản địa và hỏi đáp tại{" "}
                  {matchedZone.shortName}.
                </p>
              </div>
              <Link
                href={`/khu-vuc/${matchedZone.slug}`}
                className="ag-btn-gold px-5 py-2.5 text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0"
              >
                Xem khu vực {matchedZone.shortName} <ArrowRight className="w-4 h-4" />
              </Link>
            </section>
          ) : (
            <section className="bg-[#1c3d31] text-white rounded-2xl p-6 space-y-4">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#f0d870]">
                  <Compass className="w-3.5 h-3.5" /> 04 Phân khu du lịch An Giang
                </span>
                <h2 className="font-serif text-xl font-bold text-white">
                  Khám phá cẩm nang & homestay theo từng khu vực
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ALL_ZONE_SEO_PROFILES.map((z) => (
                  <Link
                    key={z.slug}
                    href={`/khu-vuc/${z.slug}`}
                    className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-[#d4af37] hover:text-[#122a21] text-sm font-semibold text-white transition-colors"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      {z.name}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </Link>
                ))}
              </div>
            </section>
          )}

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
                      <span className="inline-flex items-center gap-1 text-xs text-[#4b5563]">
                        <MapPin className="w-3 h-3 text-[#7c5e08]" aria-hidden="true" />
                        {hs.zoneName}
                      </span>
                      <h3 className="font-serif text-base font-bold text-[#1c3d31] group-hover:text-[#7c5e08] transition-colors truncate">
                        {hs.name}
                      </h3>
                      {!!hs.minBasePrice && hs.minBasePrice > 0 && (
                        <p className="text-xs font-bold text-[#1c3d31] mt-1">
                          Từ {formatVnd(hs.minBasePrice)}
                          <span className="font-normal text-[#4b5563]"> / đêm</span>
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

          {relatedPosts.length > 0 && (
            <section className="space-y-4 pt-6 border-t border-black/10">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
                  Bài Viết Cẩm Nang Liên Quan
                </h2>
                <Link
                  href="/blog"
                  className="text-xs font-semibold text-[#1c3d31] hover:text-[#d4af37] inline-flex items-center gap-1"
                >
                  Tất cả bài viết <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {relatedPosts.map((item) => (
                  <article key={item.id} className="ag-card overflow-hidden flex flex-col group">
                    <Link
                      href={`/blog/${item.slug}`}
                      className="block relative aspect-[16/10] bg-[#1c3d31]/10 overflow-hidden"
                    >
                      <SafeImage
                        src={getBlogImage(item.slug, item.title)}
                        alt={item.title}
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </Link>
                    <div className="p-4 flex-1 flex flex-col">
                      <Link href={`/blog/${item.slug}`}>
                        <h3 className="font-serif text-base font-bold text-[#1c3d31] group-hover:text-[#d4af37] transition-colors line-clamp-2 mb-2">
                          {item.title}
                        </h3>
                      </Link>
                      <p className="text-xs text-[#4b5563] line-clamp-2 mb-3">{item.metaDesc}</p>
                      <Link
                        href={`/blog/${item.slug}`}
                        className="mt-auto inline-flex items-center gap-1 text-xs font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                      >
                        Đọc tiếp <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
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
