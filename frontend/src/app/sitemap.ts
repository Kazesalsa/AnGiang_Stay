import type { MetadataRoute } from "next";
import { SERVER_API_BASE_URL } from "@/lib/api";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const apiUrl = SERVER_API_BASE_URL;
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${siteUrl}/homestays`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/experiences`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${siteUrl}/map`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${siteUrl}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
  ];

  let homestaySlugs: string[] = [];
  let blogSlugs: string[] = [];

  try {
    const [hRes, bRes] = await Promise.all([
      fetch(`${apiUrl}/api/v1/public/homestays?size=50`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(3000),
      }),
      fetch(`${apiUrl}/api/v1/public/blogs?size=50`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(3000),
      }),
    ]);
    if (hRes.ok) {
      const hJson = await hRes.json();
      const items = hJson?.data?.content;
      if (Array.isArray(items)) {
        homestaySlugs = items.map((x: { slug: string }) => x.slug);
      }
    }
    if (bRes.ok) {
      const bJson = await bRes.json();
      const items = bJson?.data?.content;
      if (Array.isArray(items)) {
        blogSlugs = items.map((x: { slug: string }) => x.slug);
      }
    }
  } catch {
    // Return static routes if backend is unreachable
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
