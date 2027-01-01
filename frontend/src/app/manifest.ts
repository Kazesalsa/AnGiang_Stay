import type { MetadataRoute } from "next";
import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND_NAME} — ${BRAND_TAGLINE}`,
    short_name: BRAND_NAME,
    description:
      "Nền tảng đặt phòng homestay và trải nghiệm du lịch bản địa tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên (An Giang).",
    start_url: "/",
    display: "standalone",
    background_color: "#f4efeb",
    theme_color: "#1c3d31",
    lang: "vi",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
