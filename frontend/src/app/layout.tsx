import type { Metadata } from "next";
import { Be_Vietnam_Pro, Playfair_Display } from "next/font/google";
import { AuthProvider } from "@/lib/auth-context";
import { SITE_URL, toAbsoluteUrl } from "@/lib/format";
import { ALL_AN_GIANG_BANNER } from "@/lib/media";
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

const DEFAULT_OG_IMAGE = toAbsoluteUrl(ALL_AN_GIANG_BANNER);

export const metadata: Metadata = {
  metadataBase: SITE_URL ? new URL(SITE_URL) : undefined,
  title: {
    default: "ThatSon Trails — Đặt Phòng Homestay & Trải Nghiệm Du Lịch Bản Địa An Giang",
    template: "%s | ThatSon Trails",
  },
  description:
    "Nền tảng TMĐT đặt phòng homestay và trải nghiệm du lịch bản địa tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên (An Giang). Lịch phòng real-time, bản đồ GPS, thanh toán PayOS VietQR an toàn.",
  keywords: [
    "homestay An Giang",
    "đặt phòng Châu Đốc",
    "homestay Trà Sư Tịnh Biên",
    "homestay Hồ Tà Pạ Tri Tôn",
    "du lịch bản địa An Giang",
    "ThatSon Trails",
  ],
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: toAbsoluteUrl("/"),
    siteName: "ThatSon Trails",
    title: "ThatSon Trails — Đặt Phòng Homestay & Trải Nghiệm Du Lịch An Giang",
    description:
      "Khám phá 15 Homestay chọn lọc, 15 trải nghiệm bản địa và bản đồ 12 điểm tham quan nổi tiếng tại 4 phân khu An Giang.",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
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
  robots: { index: true, follow: true },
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
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(location.pathname==="/"&&!navigator.webdriver&&!/Lighthouse|HeadlessChrome/i.test(navigator.userAgent)&&!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)&&!sessionStorage.getItem("thatson_intro_seen_v1")){document.documentElement.classList.add("ag-intro-boot");setTimeout(function(){document.documentElement.classList.remove("ag-intro-boot");},4500);}}catch(e){}})();`,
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
