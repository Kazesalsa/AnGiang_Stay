import type { Metadata } from "next";
import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import { HomestayDetailClient } from "@/components/homestay/HomestayDetailClient";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { getHomestayAddress, getHomestayImage } from "@/lib/media";
import type { HomestayDetail } from "@/types/api";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

const fetchHomestay = cache(async (slug: string): Promise<HomestayDetail | null> => {
  try {
    const res = await fetch(
      `${SERVER_API_BASE_URL}/api/v1/public/homestays/slug/${encodeURIComponent(slug)}`,
      { cache: "no-store", signal: AbortSignal.timeout(3000) }
    );
    if (res.ok) {
      const json = await res.json();
      if (json?.data) return json.data as HomestayDetail;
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
  const hs = await fetchHomestay(slug);
  if (!hs) return { title: "Không tìm thấy Homestay" };

  const minPrice = hs.roomTypes.reduce(
    (min, rt) => Math.min(min, rt.basePrice),
    Infinity
  );
  const address = getHomestayAddress(hs.id, hs.zoneName);
  const priceLabel = Number.isFinite(minPrice)
    ? `${minPrice.toLocaleString("vi-VN")} ₫/đêm`
    : "ưu đãi";

  return {
    title: `${hs.name} — ${hs.zoneName}`,
    description: `Đặt phòng tại ${hs.name} (${address}). Giá từ ${priceLabel}.`,
    openGraph: {
      title: `${hs.name} | ThatSon Trails`,
      description:
        hs.reviewCount > 0
          ? `${address} • Đánh giá ${hs.avgRating}/5 (${hs.reviewCount} lượt).`
          : `${address} • Giá phòng từ ${priceLabel}.`,
      url: `${SITE_URL}/homestays/${hs.slug}`,
      images: [{ url: getHomestayImage(hs.slug) }],
    },
  };
}

export default async function HomestayDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const homestay = await fetchHomestay(slug);
  if (!homestay) notFound();

  const lodgingJsonLd = {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    name: homestay.name,
    url: `${SITE_URL}/homestays/${homestay.slug}`,
    image: getHomestayImage(homestay.slug),
    address: {
      "@type": "PostalAddress",
      streetAddress: getHomestayAddress(homestay.id, homestay.zoneName),
      addressLocality: homestay.zoneName,
      addressRegion: "An Giang",
      addressCountry: "VN",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: homestay.lat,
      longitude: homestay.lng,
    },
    aggregateRating:
      homestay.reviewCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: homestay.avgRating,
            reviewCount: homestay.reviewCount,
          }
        : undefined,
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Homestay", item: `${SITE_URL}/homestays` },
      {
        "@type": "ListItem",
        position: 3,
        name: homestay.name,
        item: `${SITE_URL}/homestays/${homestay.slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(lodgingJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <Suspense fallback={<div className="min-h-screen bg-[#f4efeb]" />}>
        <HomestayDetailClient initialHomestay={homestay} />
      </Suspense>
    </>
  );
}
