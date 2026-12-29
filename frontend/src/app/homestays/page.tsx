import type { Metadata } from "next";
import { Suspense } from "react";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { toAbsoluteUrl } from "@/lib/format";
import { ALL_AN_GIANG_BANNER } from "@/lib/media";
import type { HomestaySummary, PageResponse } from "@/types/api";
import { HomestaysClient } from "./HomestaysClient";

const PAGE_URL = toAbsoluteUrl("/homestays");
const OG_IMG = toAbsoluteUrl(ALL_AN_GIANG_BANNER);

export const metadata: Metadata = {
  title: "Danh Sách Homestay Tại An Giang — Châu Đốc, Tịnh Biên, Tri Tôn, Long Xuyên",
  description:
    "Tìm kiếm và đặt phòng 15+ Homestay chọn lọc tại Châu Đốc (Núi Sam), Tịnh Biên (Rừng Tràm Trà Sư), Tri Tôn (Hồ Tà Pạ) và Long Xuyên. Lọc theo ngày nhận phòng, số khách và mức giá minh bạch.",
  alternates: { canonical: PAGE_URL },
  openGraph: {
    type: "website",
    title: "Homestay Tại An Giang | ThatSon Trails",
    description:
      "Lọc nhanh homestay trống phòng theo ngày tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.",
    url: PAGE_URL,
    images: [{ url: OG_IMG, alt: "Homestay An Giang" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Homestay Tại An Giang | ThatSon Trails",
    description:
      "Lọc nhanh homestay trống phòng theo ngày tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.",
    images: [OG_IMG],
  },
};

async function fetchInitialHomestays(): Promise<{ items: HomestaySummary[]; total: number }> {
  try {
    const res = await fetch(`${SERVER_API_BASE_URL}/api/v1/public/homestays?page=0&size=9`, {
      next: { revalidate: 120 },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return { items: [], total: 0 };
    const data = (await res.json())?.data as PageResponse<HomestaySummary> | undefined;
    return { items: data?.content ?? [], total: data?.totalElements ?? 0 };
  } catch {
    return { items: [], total: 0 };
  }
}

export default async function HomestaysPage() {
  const { items, total } = await fetchInitialHomestays();
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f4efeb]" />}>
      <HomestaysClient initialItems={items} initialTotal={total} />
    </Suspense>
  );
}
