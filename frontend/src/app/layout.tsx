import type { Metadata } from "next";
import { Be_Vietnam_Pro, Playfair_Display } from "next/font/google";
import { AuthProvider } from "@/lib/auth-context";
import { SITE_URL, toAbsoluteUrl } from "@/lib/format";
import {
  BOT_UA_PATTERN,
  BRAND_NAME,
  DEFAULT_OG_IMAGE_PATH,
  DEFAULT_OG_IMAGE_SIZE,
} from "@/lib/seo";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700"],
  style: ["normal", "italic"],
  variable: "--font-playfair",
  display: "swap",
});
const beVietnam = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-be-vietnam",
  display: "swap",
});

const DEFAULT_OG_IMAGE = toAbsoluteUrl(DEFAULT_OG_IMAGE_PATH);
const GOOGLE_VERIFICATION =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || process.env.GOOGLE_SITE_VERIFICATION;
const BING_VERIFICATION =
  process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION || process.env.BING_SITE_VERIFICATION;

export const metadata: Metadata = {
  metadataBase: SITE_URL ? new URL(SITE_URL) : undefined,
  applicationName: BRAND_NAME,
  title: {
    default: "ThatSon Trails — Đặt Homestay & Du Lịch Bản Địa An Giang",
    template: "%s | ThatSon Trails",
  },
  description:
    "Đặt homestay và trải nghiệm bản địa tại Châu Đốc, Tịnh Biên, Tri Tôn, Long Xuyên (An Giang). Lịch phòng real-time, bản đồ GPS, thanh toán PayOS VietQR.",
  keywords: [
    "ThatSon Trails",
    "Thất Sơn Trails",
    "AnGiangStay",
    "An Giang Stay",
    "homestay An Giang",
    "đặt phòng homestay An Giang",
    "homestay Châu Đốc Núi Sam",
    "homestay Rừng Tràm Trà Sư Tịnh Biên",
    "homestay Núi Cấm Thiên Cấm Sơn",
    "homestay Hồ Tà Pạ Tri Tôn",
    "homestay Cù Lao Ông Hổ Long Xuyên",
    "du lịch bản địa An Giang",
    "trải nghiệm miền Bảy Núi",
  ],
  authors: [{ name: BRAND_NAME, url: SITE_URL || undefined }],
  creator: BRAND_NAME,
  publisher: BRAND_NAME,
  category: "travel",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: toAbsoluteUrl("/"),
    siteName: BRAND_NAME,
    title: "ThatSon Trails — Đặt Phòng Homestay & Trải Nghiệm Du Lịch An Giang",
    description:
      "Khám phá 15 Homestay chọn lọc, 15 trải nghiệm bản địa và bản đồ 12 điểm tham quan nổi tiếng tại 4 phân khu An Giang.",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: DEFAULT_OG_IMAGE_SIZE.width,
        height: DEFAULT_OG_IMAGE_SIZE.height,
        alt: "ThatSon Trails — Đặt phòng Homestay & Trải nghiệm Du lịch An Giang",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ThatSon Trails — Đặt Phòng Homestay & Trải Nghiệm Du Lịch An Giang",
    description:
      "Khám phá 15 Homestay chọn lọc, 15 trải nghiệm bản địa và bản đồ 12 điểm tham quan nổi tiếng tại 4 phân khu An Giang.",
    images: [DEFAULT_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  verification:
    GOOGLE_VERIFICATION || BING_VERIFICATION
      ? {
          google: GOOGLE_VERIFICATION || undefined,
          other: BING_VERIFICATION ? { "msvalidate.01": BING_VERIFICATION } : undefined,
        }
      : undefined,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="vi"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${playfair.variable} ${beVietnam.variable}`}
    >
      <head>
        <link
          rel="alternate"
          type="application/rss+xml"
          title="ThatSon Trails — Cẩm nang & Homestay An Giang (RSS)"
          href={toAbsoluteUrl("/feed.xml")}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(location.pathname==="/"&&new URLSearchParams(location.search).get("intro")==="1"&&!navigator.webdriver&&!/(?:${BOT_UA_PATTERN})/i.test(navigator.userAgent)&&!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)){document.documentElement.classList.add("ag-intro-boot");setTimeout(function(){document.documentElement.classList.remove("ag-intro-boot");},4500);}}catch(e){}})();`,
          }}
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen flex flex-col bg-[#f4efeb] text-[#2c2c2c] antialiased"
      >
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
