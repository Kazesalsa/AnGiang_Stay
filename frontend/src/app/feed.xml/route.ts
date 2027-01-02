import { SERVER_API_BASE_URL } from "@/lib/api";
import { SITE_URL } from "@/lib/format";
import { getHomestayAddress, getHomestayDescription } from "@/lib/media";
import { ALL_ZONE_SEO_PROFILES, BRAND_NAME, BRAND_TAGLINE, toVnIsoDateTime } from "@/lib/seo";
import type { BlogPost, HomestaySummary, PageResponse } from "@/types/api";

// Luôn render theo yêu cầu runtime để Docker build không đóng băng RSS feed thiếu bài viết/homestay.
export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 5 * 60 * 1000;
const feedCache = new Map<string, { items: unknown[]; expiresAt: number }>();

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function fetchPage<T>(path: string): Promise<T[]> {
  const now = Date.now();
  const cached = feedCache.get(path);
  if (cached && cached.expiresAt > now) {
    return cached.items as T[];
  }
  try {
    const res = await fetch(`${SERVER_API_BASE_URL}${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return cached ? (cached.items as T[]) : [];
    const data = (await res.json())?.data as PageResponse<T> | undefined;
    const items = Array.isArray(data?.content) ? data.content : [];
    if (items.length > 0) {
      feedCache.set(path, { items, expiresAt: now + CACHE_TTL_MS });
      return items;
    }
    return cached ? (cached.items as T[]) : [];
  } catch {
    return cached ? (cached.items as T[]) : [];
  }
}

export async function GET() {
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    SITE_URL ||
    "https://thatsontrails.duckdns.org"
  ).replace(/\/+$/, "");
  const [blogs, homestays] = await Promise.all([
    fetchPage<BlogPost>("/api/v1/public/blogs?page=0&size=20"),
    fetchPage<HomestaySummary>("/api/v1/public/homestays?page=0&size=20"),
  ]);

  const items: { title: string; link: string; description: string; category: string; pubDate: string }[] = [
    ...blogs.map((post) => {
      const iso = toVnIsoDateTime(post.createdAt, "2026-01-15T00:00:00+07:00")!;
      const d = new Date(iso);
      return {
        title: post.title,
        link: `${baseUrl}/blog/${post.slug}`,
        description: post.metaDesc || post.title,
        category: "Cẩm nang du lịch An Giang",
        pubDate: Number.isNaN(d.getTime()) ? new Date("2026-01-15T00:00:00Z").toUTCString() : d.toUTCString(),
      };
    }),
    ...ALL_ZONE_SEO_PROFILES.map((z) => ({
      title: z.h1,
      link: `${baseUrl}/khu-vuc/${z.slug}`,
      description: z.description,
      category: "Khu vực du lịch An Giang",
      pubDate: new Date("2026-01-10T00:00:00Z").toUTCString(),
    })),
    ...homestays.map((h) => ({
      title: `${h.name} — ${h.zoneName}`,
      link: `${baseUrl}/homestays/${h.slug}`,
      description:
        getHomestayDescription(h) ||
        `Đặt phòng tại ${h.name} (${getHomestayAddress(h, h.zoneName)}, An Giang) trên ThatSon Trails.`,
      category: `Homestay ${h.zoneName}`,
      pubDate: new Date("2026-01-05T00:00:00Z").toUTCString(),
    })),
  ];

  const itemsXml = items
    .map(
      (item) => `  <item>
    <title>${escapeXml(item.title)}</title>
    <link>${escapeXml(item.link)}</link>
    <guid isPermaLink="true">${escapeXml(item.link)}</guid>
    <description>${escapeXml(item.description)}</description>
    <category>${escapeXml(item.category)}</category>
    <pubDate>${item.pubDate}</pubDate>
  </item>`,
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${escapeXml(`${BRAND_NAME} — ${BRAND_TAGLINE}`)}</title>
  <link>${escapeXml(`${baseUrl}/`)}</link>
  <atom:link href="${escapeXml(`${baseUrl}/feed.xml`)}" rel="self" type="application/rss+xml" />
  <description>${escapeXml("Cẩm nang du lịch, danh sách homestay chọn lọc và trải nghiệm bản địa tại Châu Đốc, Tịnh Biên, Tri Tôn, Long Xuyên (An Giang).")}</description>
  <language>vi</language>
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${itemsXml}
</channel>
</rss>`;

  const hasDynamic = blogs.length > 0 || homestays.length > 0;
  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": hasDynamic
        ? "public, s-maxage=300, stale-while-revalidate=600"
        : "no-store",
    },
  });
}
