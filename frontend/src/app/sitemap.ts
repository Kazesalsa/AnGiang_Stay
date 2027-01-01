import type { MetadataRoute } from "next";
import { SERVER_API_BASE_URL } from "@/lib/api";
import {
  ALL_AN_GIANG_BANNER,
  getBlogImage,
  getHomestayGallery,
  getHomestayImage,
} from "@/lib/media";
import { ALL_ZONE_SEO_PROFILES } from "@/lib/seo";
import type { BlogPost, HomestaySummary } from "@/types/api";

// Luôn render theo yêu cầu runtime để Docker build (không có backend) không bao giờ đóng băng sitemap rỗng.
export const dynamic = "force-dynamic";

type Entry = MetadataRoute.Sitemap[number];

const STATIC_LAST_MODIFIED = new Date("2026-04-01T00:00:00.000Z");
const CACHE_TTL_MS = 5 * 60 * 1000;
const listCache = new Map<string, { items: unknown[]; expiresAt: number }>();

async function fetchList<T>(path: string): Promise<T[]> {
  const now = Date.now();
  const cached = listCache.get(path);
  if (cached && cached.expiresAt > now) {
    return cached.items as T[];
  }
  try {
    const res = await fetch(`${SERVER_API_BASE_URL}${path}?size=500`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    const items = res.ok ? (await res.json())?.data?.content : null;
    if (Array.isArray(items) && items.length > 0) {
      listCache.set(path, { items, expiresAt: now + CACHE_TTL_MS });
      return items as T[];
    }
    return cached ? (cached.items as T[]) : [];
  } catch {
    return cached ? (cached.items as T[]) : [];
  }
}

function toFullUrl(baseUrl: string, path: string): string {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

function parseDate(raw?: string | null): Date {
  if (!raw) return STATIC_LAST_MODIFIED;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? STATIC_LAST_MODIFIED : d;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );

  const entry = (
    path: string,
    changeFrequency: Entry["changeFrequency"],
    priority: number,
    lastModified: Date = STATIC_LAST_MODIFIED,
    imagePaths: string[] = [],
  ): Entry => {
    const images = [...new Set(imagePaths.map((p) => toFullUrl(baseUrl, p)))].filter(
      (u) => u && !u.includes("&"),
    );
    return {
      url: `${baseUrl}${path}`,
      lastModified,
      changeFrequency,
      priority,
      ...(images.length > 0 ? { images } : {}),
    };
  };

  const [homestays, blogs] = await Promise.all([
    fetchList<HomestaySummary>("/api/v1/public/homestays"),
    fetchList<BlogPost>("/api/v1/public/blogs"),
  ]);

  return [
    entry("/", "daily", 1.0, STATIC_LAST_MODIFIED, [ALL_AN_GIANG_BANNER]),
    entry("/homestays", "daily", 0.95, STATIC_LAST_MODIFIED, [ALL_AN_GIANG_BANNER]),
    ...ALL_ZONE_SEO_PROFILES.map((z) =>
      entry(`/khu-vuc/${z.slug}`, "weekly", 0.9, STATIC_LAST_MODIFIED, [z.heroImage]),
    ),
    entry("/experiences", "weekly", 0.85, STATIC_LAST_MODIFIED, [
      "/images/an-giang/exp-05-xuong-tra-su.jpg",
    ]),
    entry("/map", "weekly", 0.85, STATIC_LAST_MODIFIED, ["/images/an-giang/att-07-ho-ta-pa.jpg"]),
    entry("/blog", "weekly", 0.85, STATIC_LAST_MODIFIED, [
      "/images/an-giang/att-04-rung-tram-tra-su.jpg",
    ]),
    entry("/gioi-thieu", "monthly", 0.75, STATIC_LAST_MODIFIED, [ALL_AN_GIANG_BANNER]),
    ...homestays.map((h) => {
      const gallery = getHomestayGallery(h).slice(0, 4);
      const imgs = gallery.length > 0 ? gallery : [getHomestayImage(h)].filter(Boolean);
      return entry(`/homestays/${h.slug}`, "daily", 0.85, STATIC_LAST_MODIFIED, imgs);
    }),
    ...blogs.map((b) =>
      entry(`/blog/${b.slug}`, "weekly", 0.8, parseDate(b.createdAt), [
        getBlogImage(b.slug, b.title),
      ]),
    ),
  ];
}
