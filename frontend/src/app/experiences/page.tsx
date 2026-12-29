import type { Metadata } from "next";
import { Suspense } from "react";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { toAbsoluteUrl } from "@/lib/format";
import type { Experience, Voucher } from "@/types/api";
import { ExperiencesClient } from "./ExperiencesClient";

const PAGE_URL = toAbsoluteUrl("/experiences");
const OG_IMG = toAbsoluteUrl("/images/an-giang/exp-05-xuong-tra-su.jpg");

export const metadata: Metadata = {
  title: "Trải Nghiệm Du Lịch Bản Địa An Giang — Trà Sư, Núi Cấm, Làng Chăm, Chợ Nổi",
  description:
    "Khám phá 15 trải nghiệm du lịch bản địa tại An Giang: chèo xuồng rừng tràm Trà Sư, săn mây Thiên Cấm Sơn, dệt thổ cẩm Làng Chăm, gà đốt Ô Thum và chợ nổi Long Xuyên.",
  alternates: { canonical: PAGE_URL },
  openGraph: {
    type: "website",
    title: "Trải Nghiệm Du Lịch Bản Địa An Giang | ThatSon Trails",
    description:
      "Đặt kèm tour trải nghiệm cùng người bản địa tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.",
    url: PAGE_URL,
    images: [{ url: OG_IMG, alt: "Trải nghiệm du lịch bản địa An Giang" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Trải Nghiệm Du Lịch Bản Địa An Giang | ThatSon Trails",
    description:
      "Đặt kèm tour trải nghiệm cùng người bản địa tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.",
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

export default async function ExperiencesPage() {
  const [experiences, vouchers] = await Promise.all([
    fetchJson<Experience[]>("/api/v1/public/experiences"),
    fetchJson<Voucher[]>("/api/v1/public/vouchers"),
  ]);

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f4efeb]" />}>
      <ExperiencesClient initialItems={experiences ?? []} initialVouchers={vouchers ?? []} />
    </Suspense>
  );
}
