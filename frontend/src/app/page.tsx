import type { Metadata } from "next";
import { HomeClient, type HomeInitialData } from "@/components/home/HomeClient";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { jsonLd, toAbsoluteUrl } from "@/lib/format";
import type { Attraction, BlogPost, Experience, HomestaySummary, Voucher } from "@/types/api";

export const metadata: Metadata = {
  alternates: { canonical: toAbsoluteUrl("/") },
};

const WEBSITE_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "ThatSon Trails — Đặt phòng Homestay & Trải nghiệm Du lịch An Giang",
  url: toAbsoluteUrl("/"),
  potentialAction: {
    "@type": "SearchAction",
    target: `${toAbsoluteUrl("/homestays")}?keyword={search_term_string}`,
    "query-input": "required name=search_term_string",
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

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(WEBSITE_SCHEMA) }}
      />
      <HomeClient initialData={initialData} />
    </>
  );
}
