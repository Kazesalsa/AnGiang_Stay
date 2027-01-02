import type { NextConfig } from "next";

const rawProxyTarget =
  process.env.API_PROXY_TARGET ||
  (process.env.VERCEL === "1"
    ? process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || ""
    : "");
const apiProxyTarget = rawProxyTarget.replace(/\/$/, "");
const hasValidProxyTarget = /^https?:\/\//i.test(apiProxyTarget);

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  htmlLimitedBots: /.*/,
  ...(hasValidProxyTarget ? { env: { NEXT_PUBLIC_API_PROXY: "1" } } : {}),
  async rewrites() {
    if (!hasValidProxyTarget) return [];
    return [
      { source: "/api/:path*", destination: `${apiProxyTarget}/api/:path*` },
      { source: "/uploads/:path*", destination: `${apiProxyTarget}/uploads/:path*` },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2592000,
    remotePatterns: [
      { protocol: "https", hostname: "**" },
      { protocol: "http", hostname: "**" },
    ],
  },
};

export default nextConfig;
