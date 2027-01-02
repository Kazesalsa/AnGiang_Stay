import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Compass,
  ExternalLink,
  MapPin,
  Sparkles,
  Users,
  Utensils,
  Wallet,
} from "lucide-react";
import { HomestayCard } from "@/components/homestay/HomestayCard";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { FaqAccordion } from "@/components/seo/FaqAccordion";
import { SafeImage } from "@/components/ui/SafeImage";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { buildGoogleMapsUrl, formatVnd, jsonLd, toAbsoluteUrl } from "@/lib/format";
import { getAttractionImage, getBlogImage, getExperienceImage, getHomestayImage } from "@/lib/media";
import {
  ALL_ZONE_SEO_PROFILES,
  buildBreadcrumbJsonLd,
  buildDestinationJsonLd,
  buildFaqJsonLd,
  buildItemListJsonLd,
  getZoneSeoBySlug,
  matchBlogsForZone,
} from "@/lib/seo";
import type { Attraction, BlogPost, Experience, HomestaySummary, PageResponse } from "@/types/api";

// Render theo yêu cầu runtime (kèm Data Cache 120s cho API) để Docker build không đóng băng trang khu vực rỗng.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = getZoneSeoBySlug((await params).slug);
  if (!profile) return { title: "Không tìm thấy khu vực" };
  const url = toAbsoluteUrl(`/khu-vuc/${profile.slug}`);
  const ogImg = toAbsoluteUrl(profile.heroImage);
  return {
    title: profile.title,
    description: profile.description,
    keywords: profile.keywords,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "vi_VN",
      title: `${profile.title} | ThatSon Trails`,
      description: profile.description,
      url,
      images: [
        {
          url: ogImg,
          width: profile.heroImageSize.width,
          height: profile.heroImageSize.height,
          alt: profile.h1,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${profile.title} | ThatSon Trails`,
      description: profile.description,
      images: [ogImg],
    },
  };
}

async function fetchJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${SERVER_API_BASE_URL}${path}`, {
      next: { revalidate: 120 },
      signal: AbortSignal.timeout(2500),
    });
    return res.ok ? (((await res.json())?.data as T | undefined) ?? null) : null;
  } catch {
    return null;
  }
}

export default async function ZoneDestinationPage({ params }: Props) {
  const profile = getZoneSeoBySlug((await params).slug);
  if (!profile) notFound();

  const [homestaysRes, attractionsRes, experiencesRes, blogsRes] = await Promise.all([
    fetchJson<PageResponse<HomestaySummary>>(
      `/api/v1/public/homestays?zoneCode=${profile.code}&page=0&size=24`,
    ),
    fetchJson<Attraction[]>(`/api/v1/public/attractions?zoneCode=${profile.code}`),
    fetchJson<Experience[]>(`/api/v1/public/experiences?zoneCode=${profile.code}`),
    fetchJson<PageResponse<BlogPost>>("/api/v1/public/blogs?page=0&size=20"),
  ]);

  const homestays = homestaysRes?.content ?? [];
  const attractions = attractionsRes ?? [];
  const experiences = experiencesRes ?? [];
  const relatedBlogs = matchBlogsForZone(blogsRes?.content ?? [], profile);
  const otherZones = ALL_ZONE_SEO_PROFILES.filter((z) => z.slug !== profile.slug);

  const schemas = [
    buildDestinationJsonLd(profile, attractions),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Homestay An Giang", path: "/homestays" },
      { name: profile.name, path: `/khu-vuc/${profile.slug}` },
    ]),
    ...(homestays.length > 0
      ? [
          buildItemListJsonLd(
            `Homestay tại ${profile.name}`,
            homestays.map((h) => ({
              name: h.name,
              path: `/homestays/${h.slug}`,
              image: getHomestayImage(h) || undefined,
            })),
          ),
        ]
      : []),
    buildFaqJsonLd(profile.faqs),
  ];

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

      <section className="relative min-h-[420px] flex items-end bg-[#122a21] pt-28 pb-12 overflow-hidden">
        <SafeImage
          src={profile.heroImage}
          alt={profile.h1}
          priority
          fetchPriority="high"
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#122a21] via-[#122a21]/65 to-black/35" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full text-white space-y-4">
          <nav aria-label="Breadcrumb" className="text-xs text-white/80 flex items-center gap-2 flex-wrap">
            <Link href="/" className="hover:text-[#f0d870]">
              Trang chủ
            </Link>
            <span>/</span>
            <Link href="/homestays" className="hover:text-[#f0d870]">
              Homestay An Giang
            </Link>
            <span>/</span>
            <span className="text-[#f0d870] font-semibold">{profile.shortName}</span>
          </nav>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white max-w-4xl leading-tight">
            {profile.h1}
          </h1>
          <p className="text-sm sm:text-base text-white/85 max-w-3xl leading-relaxed">
            {profile.description}
          </p>

          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              href={`/homestays?zoneCode=${profile.code}`}
              className="ag-btn-gold px-5 py-2.5 text-sm inline-flex items-center gap-1.5"
            >
              Lọc phòng trống theo ngày <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/map"
              className="px-5 py-2.5 rounded-full border border-white/40 text-sm font-semibold text-white hover:bg-white/10 transition-colors inline-flex items-center gap-1.5"
            >
              <MapPin className="w-4 h-4 text-[#f0d870]" /> Xem trên bản đồ GPS
            </Link>
          </div>
        </div>
      </section>

      <main className="flex-1 bg-[#f4efeb] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          {/* Thông tin nhanh & tổng quan du lịch phân khu */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 bg-white rounded-2xl p-6 sm:p-8 border border-black/5 shadow-sm space-y-5">
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1c3d31]">
                Kinh Nghiệm Lưu Trú & Du Lịch {profile.shortName}
              </h2>
              <div className="space-y-3.5 text-sm sm:text-base text-[#2c2c2c] leading-relaxed">
                {profile.introParagraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                {profile.highlightsList.map((hl) => (
                  <div
                    key={hl.title}
                    className="p-4 rounded-xl bg-[#f4efeb]/75 border border-[#1c3d31]/10 space-y-1.5"
                  >
                    <h3 className="font-serif text-base font-bold text-[#1c3d31]">{hl.title}</h3>
                    <p className="text-xs text-[#4b5563] leading-relaxed">{hl.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <aside className="lg:col-span-4 bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-4">
              <h2 className="font-serif text-xl font-bold text-[#1c3d31]">
                Thông Tin Nhanh {profile.shortName}
              </h2>
              <dl className="space-y-3.5 text-sm">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#d4af37] shrink-0 mt-1" />
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wider text-[#6b7280]">
                      Thời điểm đẹp nhất
                    </dt>
                    <dd className="text-[#2c2c2c] mt-0.5">{profile.bestTime}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Wallet className="w-4 h-4 text-[#d4af37] shrink-0 mt-1" />
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wider text-[#6b7280]">
                      Giá phòng tham khảo
                    </dt>
                    <dd className="font-semibold text-[#1c3d31] mt-0.5">{profile.typicalPrice}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Users className="w-4 h-4 text-[#d4af37] shrink-0 mt-1" />
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wider text-[#6b7280]">
                      Phù hợp cho
                    </dt>
                    <dd className="text-[#2c2c2c] mt-0.5">{profile.idealFor}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 pt-2 border-t border-black/5">
                  <Utensils className="w-4 h-4 text-[#d4af37] shrink-0 mt-1" />
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wider text-[#6b7280]">
                      Đặc sản nên thử
                    </dt>
                    <dd className="flex flex-wrap gap-1.5 mt-1.5">
                      {profile.localSpecialties.map((dish) => (
                        <span
                          key={dish}
                          className="px-2.5 py-1 rounded-full bg-[#f4efeb] text-xs font-medium text-[#1c3d31]"
                        >
                          {dish}
                        </span>
                      ))}
                    </dd>
                  </div>
                </div>
              </dl>
            </aside>
          </section>

          {/* Danh sách Homestay tại phân khu */}
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1c3d31]">
                  Homestay Chọn Lọc Tại {profile.shortName} ({homestays.length})
                </h2>
                <p className="text-sm text-[#6b7280] mt-1">
                  Đặt phòng trực tiếp với lịch trống cập nhật real-time và thanh toán PayOS VietQR.
                </p>
              </div>
              <Link
                href={`/homestays?zoneCode=${profile.code}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1c3d31] hover:text-[#d4af37]"
              >
                Lọc theo ngày & giá <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {homestays.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {homestays.map((h) => (
                  <HomestayCard key={h.id} homestay={h} />
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-8 border border-black/5 text-center space-y-3">
                <p className="text-sm text-[#6b7280]">
                  Xem đầy đủ danh sách homestay trống phòng theo ngày tại {profile.name}.
                </p>
                <Link
                  href={`/homestays?zoneCode=${profile.code}`}
                  className="ag-btn-forest px-5 py-2.5 text-sm inline-flex items-center gap-1.5"
                >
                  Tìm Homestay {profile.shortName} <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </section>

          {/* Điểm tham quan nổi bật */}
          {attractions.length > 0 && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1c3d31] flex items-center gap-2">
                  <Compass className="w-6 h-6 text-[#d4af37]" />
                  Điểm Tham Quan Nổi Tiếng Tại {profile.shortName}
                </h2>
                <Link
                  href="/map"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                >
                  Mở bản đồ An Giang <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {attractions.map((at) => (
                  <article key={at.id} className="ag-card overflow-hidden flex flex-col">
                    <div className="relative aspect-[16/10] bg-[#1c3d31]/10">
                      <SafeImage
                        src={getAttractionImage(at.id, at.name)}
                        alt={`${at.name} — ${profile.shortName}, An Giang`}
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover"
                      />
                      <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#122a21]/85 text-[#f0d870] text-xs font-semibold">
                        {at.category}
                      </span>
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                      <h3 className="font-serif text-lg font-bold text-[#1c3d31]">{at.name}</h3>
                      <div className="flex items-center justify-between text-xs pt-2 border-t border-black/5">
                        <span className="text-[#6b7280]">{profile.shortName}, An Giang</span>
                        <a
                          href={buildGoogleMapsUrl(at.lat, at.lng, at.name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                        >
                          Chỉ đường <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Trải nghiệm bản địa */}
          {experiences.length > 0 && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1c3d31] flex items-center gap-2">
                  <Sparkles className="w-6 h-6 text-[#d4af37]" />
                  Trải Nghiệm Bản Địa Tại {profile.shortName}
                </h2>
                <Link
                  href={`/experiences?zoneCode=${profile.code}`}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                >
                  Xem tất cả trải nghiệm <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {experiences.map((exp) => (
                  <article key={exp.id} className="ag-card overflow-hidden flex flex-col">
                    <div className="relative aspect-[16/10] bg-[#1c3d31]/10">
                      <SafeImage
                        src={getExperienceImage(exp.id, exp.name)}
                        alt={exp.name}
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <h3 className="font-serif text-lg font-bold text-[#1c3d31] mb-1">
                        {exp.name}
                      </h3>
                      <p className="text-xs text-[#6b7280] mb-4">Đối tác: {exp.partnerName}</p>
                      <div className="mt-auto pt-3 border-t border-black/5 flex items-center justify-between gap-2">
                        <span className="font-bold text-[#1c3d31]">
                          {formatVnd(exp.price)}
                          <span className="text-xs font-normal text-[#6b7280]"> / khách</span>
                        </span>
                        <Link
                          href={`/homestays?zoneCode=${profile.code}`}
                          className="text-xs font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                        >
                          Đặt kèm phòng →
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Bài viết cẩm nang liên quan */}
          {relatedBlogs.length > 0 && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1c3d31]">
                  Cẩm Nang Du Lịch {profile.shortName} & An Giang
                </h2>
                <Link
                  href="/blog"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                >
                  Tất cả bài viết <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {relatedBlogs.map((post) => (
                  <article key={post.id} className="ag-card overflow-hidden flex flex-col group">
                    <Link
                      href={`/blog/${post.slug}`}
                      className="block relative aspect-[16/10] bg-[#1c3d31]/10 overflow-hidden"
                    >
                      <SafeImage
                        src={getBlogImage(post.slug, post.title)}
                        alt={post.title}
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </Link>
                    <div className="p-5 flex-1 flex flex-col">
                      <Link href={`/blog/${post.slug}`}>
                        <h3 className="font-serif text-lg font-bold text-[#1c3d31] group-hover:text-[#d4af37] transition-colors line-clamp-2 mb-2">
                          {post.title}
                        </h3>
                      </Link>
                      <p className="text-sm text-[#6b7280] line-clamp-3 mb-4">{post.metaDesc}</p>
                      <Link
                        href={`/blog/${post.slug}`}
                        className="mt-auto inline-flex items-center gap-1.5 text-xs font-semibold text-[#1c3d31] hover:text-[#d4af37]"
                      >
                        Đọc cẩm nang <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* FAQ Khu vực */}
          <FaqAccordion
            title={`Câu Hỏi Thường Gặp Khi Đặt Homestay ${profile.shortName}`}
            items={profile.faqs}
          />

          {/* Liên kết nội bộ sang 3 phân khu còn lại */}
          <section className="space-y-5 pt-4 border-t border-black/10">
            <h2 className="font-serif text-2xl font-bold text-[#1c3d31]">
              Khám Phá Các Phân Khu Du Lịch Khác Tại An Giang
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {otherZones.map((z) => (
                <Link
                  key={z.slug}
                  href={`/khu-vuc/${z.slug}`}
                  className="group ag-card overflow-hidden flex items-center gap-4 p-3.5"
                >
                  <div className="relative w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-[#1c3d31]/10">
                    <SafeImage
                      src={z.heroImage}
                      alt={z.name}
                      sizes="80px"
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-serif text-base font-bold text-[#1c3d31] group-hover:text-[#d4af37] transition-colors">
                      {z.name}
                    </h3>
                    <p className="text-xs text-[#6b7280] mt-1 line-clamp-2">{z.typicalPrice}</p>
                  </div>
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
