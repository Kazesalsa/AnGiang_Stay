import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/format";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/homestays", "/experiences", "/map", "/blog"],
        disallow: [
          "/admin",
          "/host",
          "/account",
          "/checkout",
          "/payment",
          "/login",
          "/register",
          "/api",
        ],
      },
    ],
    sitemap: SITE_URL ? `${SITE_URL}/sitemap.xml` : undefined,
  };
}
