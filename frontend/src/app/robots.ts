import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/format";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/homestays",
          "/khu-vuc",
          "/experiences",
          "/map",
          "/blog",
          "/gioi-thieu",
          "/feed.xml",
          "/api/v1/public/",
        ],
        disallow: [
          "/admin",
          "/host",
          "/account",
          "/checkout",
          "/payment",
          "/contracts",
          "/login",
          "/register",
          "/api/v1/public/tracking",
          "/api/v1/public/contracts",
          "/api/",
        ],
      },
    ],
    sitemap: SITE_URL ? `${SITE_URL}/sitemap.xml` : undefined,
    host: SITE_URL || undefined,
  };
}
