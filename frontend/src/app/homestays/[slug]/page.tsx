import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { HomestayDetailClient } from "@/components/homestay/HomestayDetailClient";
import { buildQuery } from "@/lib/api";
import { addDays, jsonLd, toAbsoluteUrl, toIsoDate } from "@/lib/format";
import { getHomestayAddress, getHomestayDescription, getHomestayImage } from "@/lib/media";
import { fetchPublicApi, type PublicFetchResult } from "@/lib/server-fetch";
import {
  BRAND_NAME,
  buildBreadcrumbJsonLd,
  buildHomestayJsonLd,
  buildHomestayTitle,
  getKnownImageSize,
  getZoneSeoByCode,
  matchBlogsForZone,
  truncateMetaDesc,
  zonePath,
} from "@/lib/seo";
import type { BlogPost, HomestayDetail, HomestaySummary, PageResponse, Review } from "@/types/api";

type RawSearchParams = Record<string, string | string[] | undefined>;
const firstStr = (v: string | string[] | undefined): string =>
  (Array.isArray(v) ? v[0] : v)?.trim() || "";

function parseStayDates(
  sp: RawSearchParams,
  todayIso: string,
): { checkIn: string; checkOut: string; hasExplicitDates: boolean } {
  const qIn = firstStr(sp.checkIn);
  const qOut = firstStr(sp.checkOut);
  const hasValidIn = /^\d{4}-\d{2}-\d{2}$/.test(qIn) && qIn >= todayIso;
  const checkIn = hasValidIn ? qIn : addDays(todayIso, 1);
  const checkOut =
    hasValidIn && /^\d{4}-\d{2}-\d{2}$/.test(qOut) && qOut > checkIn ? qOut : addDays(checkIn, 2);
  return { checkIn, checkOut, hasExplicitDates: hasValidIn };
}

const fetchHomestay = cache(
  (
    slug: string,
    checkIn: string,
    checkOut: string,
    bypassCache: boolean,
  ): Promise<PublicFetchResult<HomestayDetail>> => {
    const qs = buildQuery({ checkIn, checkOut });
    return fetchPublicApi<HomestayDetail>(
      `/api/v1/public/homestays/slug/${encodeURIComponent(slug)}${qs}`,
      {
        revalidateSec: bypassCache ? 0 : 120,
        timeoutMs: 8000,
        allowStale: !bypassCache,
      },
    );
  },
);

async function fetchJson<T>(path: string, revalidateSec = 120): Promise<T | null> {
  const res = await fetchPublicApi<T>(path, { revalidateSec, timeoutMs: 8000 });
  return res.data;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<RawSearchParams>;
}): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { checkIn, checkOut, hasExplicitDates } = parseStayDates(sp, toIsoDate(new Date()));
  const { data: hs } = await fetchHomestay(slug, checkIn, checkOut, hasExplicitDates);
  if (!hs) return { title: "Không tìm thấy Homestay" };
  const prices = hs.roomTypes.map((rt) => rt.basePrice).filter((p) => Number.isFinite(p) && p > 0);
  const minPrice = prices.length ? Math.min(...prices) : Infinity;
  const address = getHomestayAddress(hs, hs.zoneName);
  const priceLabel = Number.isFinite(minPrice)
    ? `${minPrice.toLocaleString("vi-VN")} ₫/đêm`
    : "ưu đãi";
  const url = toAbsoluteUrl(`/homestays/${hs.slug}`);
  const rawImage = getHomestayImage(hs);
  const ogImage = toAbsoluteUrl(rawImage);
  const ogImageSize = getKnownImageSize(rawImage);
  const zoneSeo = getZoneSeoByCode(hs.zoneCode);
  const description = truncateMetaDesc(
    getHomestayDescription(hs) ||
      `Đặt phòng tại ${hs.name} (${address}). Giá từ ${priceLabel}, lịch trống real-time, thanh toán PayOS VietQR trên ThatSon Trails.`,
  );
  const ogDesc =
    hs.reviewCount > 0
      ? `${address} • Đánh giá ${hs.avgRating}/5 (${hs.reviewCount} lượt) • Giá từ ${priceLabel}.`
      : `${address} • Giá phòng từ ${priceLabel}.`;
  return {
    title: buildHomestayTitle(hs.name, hs.zoneCode),
    description,
    keywords: [
      hs.name,
      `đặt phòng ${hs.name}`,
      `homestay ${zoneSeo.shortName}`,
      "homestay An Giang",
      "ThatSon Trails",
    ],
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "vi_VN",
      siteName: BRAND_NAME,
      title: `${hs.name} | ThatSon Trails`,
      description: ogDesc,
      url,
      images: [{ url: ogImage, ...(ogImageSize ?? {}), alt: hs.name }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${hs.name} | ThatSon Trails`,
      description: ogDesc,
      images: [ogImage],
    },
  };
}

export default async function HomestayDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const todayIso = toIsoDate(new Date());
  const { checkIn, checkOut, hasExplicitDates } = parseStayDates(sp, todayIso);
  const hsRes = await fetchHomestay(slug, checkIn, checkOut, hasExplicitDates);
  const homestay = hsRes.data;
  if (!homestay) {
    if (hsRes.notFound) notFound();
    throw new Error(`Tạm thời không tải được Homestay "${slug}" từ máy chủ`);
  }

  const zoneSeo = getZoneSeoByCode(homestay.zoneCode);

  const [reviewsPage, zoneHomestaysPage, blogsPage] = await Promise.all([
    homestay.reviewCount > 0
      ? fetchJson<PageResponse<Review>>(
          `/api/v1/public/homestays/${homestay.id}/reviews?page=0&size=5`,
          120,
        )
      : Promise.resolve(null),
    fetchJson<PageResponse<HomestaySummary>>(
      `/api/v1/public/homestays?zoneCode=${homestay.zoneCode}&page=0&size=6`,
      120,
    ),
    fetchJson<PageResponse<BlogPost>>("/api/v1/public/blogs?page=0&size=12", 120),
  ]);

  const reviews = reviewsPage?.content ?? [];
  const relatedHomestays = (zoneHomestaysPage?.content ?? [])
    .filter((h) => h.id !== homestay.id)
    .slice(0, 3);
  const relatedBlogs = matchBlogsForZone(blogsPage?.content ?? [], zoneSeo).slice(0, 3);

  const schemas = [
    buildHomestayJsonLd(homestay, reviews),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Homestay", path: "/homestays" },
      { name: zoneSeo.shortName, path: zonePath(homestay.zoneCode) },
      { name: homestay.name, path: `/homestays/${homestay.slug}` },
    ]),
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
      <HomestayDetailClient
        initialHomestay={homestay}
        initialReviews={reviews}
        initialTodayIso={todayIso}
        initialCheckIn={checkIn}
        initialCheckOut={checkOut}
        relatedHomestays={relatedHomestays}
        relatedBlogs={relatedBlogs}
      />
    </>
  );
}
