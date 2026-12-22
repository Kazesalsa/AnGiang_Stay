import type { MetadataRoute } from "next";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { SITE_URL } from "@/lib/format";

type Entry = MetadataRoute.Sitemap[number];

async function fetchSlugs(path: string): Promise<string[]> {
  try {
    const res = await fetch(`${SERVER_API_BASE_URL}${path}?size=50`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(3000),
    });
    const items = res.ok ? (await res.json())?.data?.content : null;
    return Array.isArray(items) ? items.map((x: { slug: string }) => x.slug) : [];
  } catch {
    return []; // backend không truy cập được → chỉ trả các route tĩnh
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!SITE_URL) return []; // sitemap cần URL tuyệt đối: đặt NEXT_PUBLIC_SITE_URL
  const now = new Date();
  const entry = (
    path: string,
    changeFrequency: Entry["changeFrequency"],
    priority: number,
  ): Entry => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  });
  const [homestays, blogs] = await Promise.all([
    fetchSlugs("/api/v1/public/homestays"),
    fetchSlugs("/api/v1/public/blogs"),
  ]);
  return [
    entry("/", "daily", 1),
    entry("/homestays", "daily", 0.9),
    entry("/experiences", "weekly", 0.85),
    entry("/map", "weekly", 0.85),
    entry("/blog", "weekly", 0.8),
    ...homestays.map((s) => entry(`/homestays/${s}`, "daily", 0.85)),
    ...blogs.map((s) => entry(`/blog/${s}`, "weekly", 0.75)),
  ];
}
