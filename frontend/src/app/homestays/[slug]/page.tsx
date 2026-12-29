import type { Metadata } from "next";
import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import { HomestayDetailClient } from "@/components/homestay/HomestayDetailClient";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { formatVnd, jsonLd, toAbsoluteUrl } from "@/lib/format";
import { getHomestayAddress, getHomestayDescription, getHomestayImage } from "@/lib/media";
import type { HomestayDetail, Review } from "@/types/api";

const fetchHomestay = cache(async (slug: string): Promise<HomestayDetail | null> => {
  try {
    const res = await fetch(
      `${SERVER_API_BASE_URL}/api/v1/public/homestays/slug/${encodeURIComponent(slug)}`,
      { cache: "no-store", signal: AbortSignal.timeout(3000) },
    );
    return res.ok ? ((await res.json())?.data as HomestayDetail) || null : null;
  } catch {
    return null;
  }
});

async function fetchTopReviews(homestayId: number): Promise<Review[]> {
  try {
    const res = await fetch(
      `${SERVER_API_BASE_URL}/api/v1/public/homestays/${homestayId}/reviews?page=0&size=3`,
      { cache: "no-store", signal: AbortSignal.timeout(2500) },
    );
    const content = res.ok ? (await res.json())?.data?.content : null;
    return Array.isArray(content) ? (content as Review[]) : [];
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const hs = await fetchHomestay((await params).slug);
  if (!hs) return { title: "Không tìm thấy Homestay" };
  const prices = hs.roomTypes.map((rt) => rt.basePrice).filter((p) => Number.isFinite(p) && p > 0);
  const minPrice = prices.length ? Math.min(...prices) : Infinity;
  const address = getHomestayAddress(hs, hs.zoneName);
  const priceLabel = Number.isFinite(minPrice)
    ? `${minPrice.toLocaleString("vi-VN")} ₫/đêm`
    : "ưu đãi";
  const url = toAbsoluteUrl(`/homestays/${hs.slug}`);
  const ogImage = toAbsoluteUrl(getHomestayImage(hs));
  const description =
    getHomestayDescription(hs).slice(0, 160) ||
    `Đặt phòng tại ${hs.name} (${address}). Giá từ ${priceLabel}.`;
  const ogDesc =
    hs.reviewCount > 0
      ? `${address} • Đánh giá ${hs.avgRating}/5 (${hs.reviewCount} lượt).`
      : `${address} • Giá phòng từ ${priceLabel}.`;
  return {
    title: `${hs.name} — ${hs.zoneName}`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      title: `${hs.name} | ThatSon Trails`,
      description: ogDesc,
      url,
      images: [{ url: ogImage, alt: hs.name }],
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
}: {
  params: Promise<{ slug: string }>;
}) {
  const homestay = await fetchHomestay((await params).slug);
  if (!homestay) notFound();

  const reviews = homestay.reviewCount > 0 ? await fetchTopReviews(homestay.id) : [];
  const url = toAbsoluteUrl(`/homestays/${homestay.slug}`);
  const imageUrl = toAbsoluteUrl(getHomestayImage(homestay));

  const prices = homestay.roomTypes
    .map((rt) => Number(rt.basePrice))
    .filter((p) => Number.isFinite(p) && p > 0);
  const minPrice = prices.length ? Math.min(...prices) : null;
  const maxPrice = prices.length ? Math.max(...prices) : null;
  const priceRange =
    minPrice != null && maxPrice != null
      ? minPrice === maxPrice
        ? formatVnd(minPrice)
        : `${formatVnd(minPrice)} - ${formatVnd(maxPrice)}`
      : undefined;

  const makesOffer = homestay.roomTypes
    .filter((rt) => Number.isFinite(Number(rt.basePrice)) && Number(rt.basePrice) > 0)
    .map((rt) => ({
      "@type": "Offer",
      name: rt.name,
      price: Number(rt.basePrice),
      priceCurrency: "VND",
      availability: rt.rooms?.some((r) => r.isActive)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      url,
    }));

  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "LodgingBusiness",
      name: homestay.name,
      description: getHomestayDescription(homestay) || undefined,
      url,
      image: imageUrl,
      priceRange,
      address: {
        "@type": "PostalAddress",
        streetAddress: getHomestayAddress(homestay, homestay.zoneName),
        addressLocality: homestay.zoneName,
        addressRegion: "An Giang",
        addressCountry: "VN",
      },
      geo: { "@type": "GeoCoordinates", latitude: homestay.lat, longitude: homestay.lng },
      makesOffer: makesOffer.length > 0 ? makesOffer : undefined,
      aggregateRating:
        homestay.reviewCount > 0
          ? {
              "@type": "AggregateRating",
              ratingValue: homestay.avgRating,
              reviewCount: homestay.reviewCount,
              bestRating: 5,
              worstRating: 1,
            }
          : undefined,
      review:
        reviews.length > 0
          ? reviews.map((r) => ({
              "@type": "Review",
              author: { "@type": "Person", name: r.reviewerName },
              datePublished: r.createdAt,
              reviewBody: r.comment,
              reviewRating: {
                "@type": "Rating",
                ratingValue: r.rating,
                bestRating: 5,
                worstRating: 1,
              },
            }))
          : undefined,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        ["Trang chủ", toAbsoluteUrl("/")],
        ["Homestay", toAbsoluteUrl("/homestays")],
        [homestay.name, url],
      ].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
    },
  ];
  return (
    <>
      {schemas.map((data) => (
        <script
          key={data["@type"]}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
        />
      ))}
      <Suspense fallback={<div className="min-h-screen bg-[#f4efeb]" />}>
        <HomestayDetailClient initialHomestay={homestay} />
      </Suspense>
    </>
  );
}
