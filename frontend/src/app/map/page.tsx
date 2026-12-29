import type { Metadata } from "next";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { toAbsoluteUrl } from "@/lib/format";
import type { Attraction, HomestaySummary, PageResponse } from "@/types/api";
import { MapClient } from "./MapClient";

const PAGE_URL = toAbsoluteUrl("/map");
const OG_IMG = toAbsoluteUrl("/images/an-giang/att-07-ho-ta-pa.jpg");

export const metadata: Metadata = {
  title: "Bản Đồ Du Lịch & Homestay An Giang — Định Vị GPS 4 Phân Khu",
  description:
    "Bản đồ tương tác GPS hiển thị vị trí các Homestay và 12 điểm tham quan nổi tiếng tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên. Hỗ trợ định vị người dùng và chỉ đường Google Maps.",
  alternates: { canonical: PAGE_URL },
  openGraph: {
    type: "website",
    title: "Bản Đồ Du Lịch & Homestay An Giang | ThatSon Trails",
    description:
      "Tra cứu vị trí homestay, khoảng cách tới Miếu Bà Chúa Xứ, Rừng Tràm Trà Sư, Hồ Tà Pạ và định vị GPS.",
    url: PAGE_URL,
    images: [{ url: OG_IMG, alt: "Bản đồ du lịch An Giang" }],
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

export default async function InteractiveMapPage() {
  const [homestaysRes, attractionsRes] = await Promise.all([
    fetchJson<PageResponse<HomestaySummary>>("/api/v1/public/homestays?page=0&size=100"),
    fetchJson<Attraction[]>("/api/v1/public/attractions"),
  ]);

  return (
    <MapClient
      initialHomestays={homestaysRes?.content ?? []}
      initialAttractions={attractionsRes ?? []}
    />
  );
}
