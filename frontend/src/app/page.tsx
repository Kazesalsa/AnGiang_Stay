import type { Metadata } from "next";
import { HomeClient, type HomeInitialData } from "@/components/home/HomeClient";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { jsonLd, toAbsoluteUrl } from "@/lib/format";
import { getHomestayImage } from "@/lib/media";
import {
  buildFaqJsonLd,
  buildItemListJsonLd,
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  HOME_FAQS,
} from "@/lib/seo";
import type { Attraction, BlogPost, Experience, HomestaySummary, Voucher } from "@/types/api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: toAbsoluteUrl("/") },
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

export default async function HomePage() {
  const [homestaysRes, attractionsRes, experiencesRes, vouchersRes, blogsRes] = await Promise.all([
    fetchJson<{ content: HomestaySummary[] }>("/api/v1/public/homestays?page=0&size=6"),
    fetchJson<Attraction[]>("/api/v1/public/attractions"),
    fetchJson<Experience[]>("/api/v1/public/experiences"),
    fetchJson<Voucher[]>("/api/v1/public/vouchers"),
    fetchJson<{ content: BlogPost[] }>("/api/v1/public/blogs?page=0&size=3"),
  ]);

  const initialData: HomeInitialData = {
    homestays: homestaysRes?.content ?? [],
    attractions: attractionsRes ?? [],
    experiences: (experiencesRes ?? []).slice(0, 6),
    vouchers: (vouchersRes ?? []).slice(0, 3),
    blogs: blogsRes?.content ?? [],
  };

  const schemas = [
    buildWebSiteJsonLd(),
    buildOrganizationJsonLd(),
    ...(initialData.homestays.length > 0
      ? [
          buildItemListJsonLd(
            "Homestay Nổi Bật Tại An Giang — ThatSon Trails",
            initialData.homestays.map((h) => ({
              name: h.name,
              path: `/homestays/${h.slug}`,
              image: getHomestayImage(h) || undefined,
            })),
          ),
        ]
      : []),
    buildFaqJsonLd(HOME_FAQS),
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
      <HomeClient initialData={initialData} />
    </>
  );
}
