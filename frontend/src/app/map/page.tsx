import type { Metadata } from "next";
import { jsonLd, toAbsoluteUrl } from "@/lib/format";
import { BRAND_NAME, buildBreadcrumbJsonLd, buildMapAttractionsJsonLd } from "@/lib/seo";
import { fetchPublicApi } from "@/lib/server-fetch";
import type { Attraction, HomestaySummary, PageResponse } from "@/types/api";
import { MapClient } from "./MapClient";

const PAGE_URL = toAbsoluteUrl("/map");
const OG_IMG = toAbsoluteUrl("/images/an-giang/att-07-ho-ta-pa.jpg");

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bản Đồ Du Lịch & Homestay An Giang (GPS 4 Khu)",
  description:
    "Bản đồ GPS tương tác hiển thị homestay và 12 điểm tham quan An Giang: Miếu Bà Chúa Xứ, Rừng Tràm Trà Sư, Hồ Tà Pạ, Chợ nổi Long Xuyên.",
  keywords: [
    "bản đồ du lịch An Giang",
    "bản đồ homestay An Giang",
    "bản đồ Rừng Tràm Trà Sư Núi Sam Hồ Tà Pạ",
    "định vị GPS điểm tham quan An Giang",
    "ThatSon Trails map",
  ],
  alternates: { canonical: PAGE_URL },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: BRAND_NAME,
    title: "Bản Đồ Du Lịch & Homestay An Giang | ThatSon Trails",
    description:
      "Tra cứu vị trí homestay, khoảng cách tới Miếu Bà Chúa Xứ, Rừng Tràm Trà Sư, Hồ Tà Pạ và định vị GPS.",
    url: PAGE_URL,
    images: [{ url: OG_IMG, width: 960, height: 600, alt: "Bản đồ du lịch An Giang" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Bản Đồ Du Lịch & Homestay An Giang | ThatSon Trails",
    description:
      "Tra cứu vị trí homestay, khoảng cách tới Miếu Bà Chúa Xứ, Rừng Tràm Trà Sư, Hồ Tà Pạ và định vị GPS.",
    images: [OG_IMG],
  },
};

async function fetchJson<T>(path: string): Promise<T | null> {
  const res = await fetchPublicApi<T>(path, { revalidateSec: 120, timeoutMs: 8000 });
  return res.data;
}

export default async function InteractiveMapPage() {
  const [homestaysRes, attractionsRes] = await Promise.all([
    fetchJson<PageResponse<HomestaySummary>>("/api/v1/public/homestays?page=0&size=100"),
    fetchJson<Attraction[]>("/api/v1/public/attractions"),
  ]);

  const attractions = attractionsRes ?? [];
  const schemas = [
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Bản đồ du lịch An Giang", path: "/map" },
    ]),
    ...(attractions.length > 0 ? [buildMapAttractionsJsonLd(attractions)] : []),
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
      <MapClient
        initialHomestays={homestaysRes?.content ?? []}
        initialAttractions={attractions}
      />
    </>
  );
}
