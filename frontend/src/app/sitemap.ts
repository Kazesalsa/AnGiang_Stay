import type { MetadataRoute } from "next";
import { FALLBACK_BLOGS, FALLBACK_HOMESTAYS } from "@/lib/fallback-data";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const apiUrl = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8080").replace(
    "://localhost",
    "://127.0.0.1"
  );
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${siteUrl}/homestays`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/experiences`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${siteUrl}/map`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${siteUrl}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
  ];

  let homestaySlugs = FALLBACK_HOMESTAYS.map((h) => h.slug);
  let blogSlugs = FALLBACK_BLOGS.map((b) => b.slug);

  try {
    const [hRes, bRes] = await Promise.all([
      fetch(`${apiUrl}/api/v1/public/homestays?size=50`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(1200),
      }),
      fetch(`${apiUrl}/api/v1/public/blogs?size=50`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(1200),
      }),
    ]);
    if (hRes.ok) {
      const hJson = await hRes.json();
      const items = hJson?.data?.content;
      if (Array.isArray(items) && items.length > 0) {
        homestaySlugs = items.map((x: { slug: string }) => x.slug);
      }
    }
    if (bRes.ok) {
      const bJson = await bRes.json();
      const items = bJson?.data?.content;
      if (Array.isArray(items) && items.length > 0) {
        blogSlugs = items.map((x: { slug: string }) => x.slug);
      }
    }
  } catch {
    // Fallback slugs when backend is offline during build
  }

  const homestayRoutes: MetadataRoute.Sitemap = homestaySlugs.map((slug) => ({
    url: `${siteUrl}/homestays/${slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.85,
  }));

  const blogRoutes: MetadataRoute.Sitemap = blogSlugs.map((slug) => ({
    url: `${siteUrl}/blog/${slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.75,
  }));

  return [...staticRoutes, ...homestayRoutes, ...blogRoutes];
}
