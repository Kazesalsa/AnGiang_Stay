import type { Metadata } from "next";
import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import { HomestayDetailClient } from "@/components/homestay/HomestayDetailClient";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { jsonLd, SITE_URL } from "@/lib/format";
import { getHomestayAddress, getHomestayDescription, getHomestayImage } from "@/lib/media";
import type { HomestayDetail } from "@/types/api";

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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const hs = await fetchHomestay((await params).slug);
  if (!hs) return { title: "Không tìm thấy Homestay" };
  const minPrice = Math.min(...hs.roomTypes.map((rt) => rt.basePrice));
  const address = getHomestayAddress(hs, hs.zoneName);
  const priceLabel = Number.isFinite(minPrice)
    ? `${minPrice.toLocaleString("vi-VN")} ₫/đêm`
    : "ưu đãi";
  return {
    title: `${hs.name} — ${hs.zoneName}`,
    description:
      getHomestayDescription(hs).slice(0, 160) ||
      `Đặt phòng tại ${hs.name} (${address}). Giá từ ${priceLabel}.`,
    openGraph: {
      title: `${hs.name} | ThatSon Trails`,
      description:
        hs.reviewCount > 0
          ? `${address} • Đánh giá ${hs.avgRating}/5 (${hs.reviewCount} lượt).`
          : `${address} • Giá phòng từ ${priceLabel}.`,
      url: `${SITE_URL}/homestays/${hs.slug}`,
      images: [{ url: getHomestayImage(hs) }],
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
  const url = `${SITE_URL}/homestays/${homestay.slug}`;
  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "LodgingBusiness",
      name: homestay.name,
      url,
      image: getHomestayImage(homestay),
      address: {
        "@type": "PostalAddress",
        streetAddress: getHomestayAddress(homestay, homestay.zoneName),
        addressLocality: homestay.zoneName,
        addressRegion: "An Giang",
        addressCountry: "VN",
      },
      geo: { "@type": "GeoCoordinates", latitude: homestay.lat, longitude: homestay.lng },
      aggregateRating:
        homestay.reviewCount > 0
          ? {
              "@type": "AggregateRating",
              ratingValue: homestay.avgRating,
              reviewCount: homestay.reviewCount,
            }
          : undefined,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        ["Trang chủ", SITE_URL || "/"],
        ["Homestay", `${SITE_URL}/homestays`],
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
