import type { Metadata } from "next";
import { Be_Vietnam_Pro, Playfair_Display } from "next/font/google";
import { AuthProvider } from "@/lib/auth-context";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700", "800"],
  style: ["normal", "italic"],
  variable: "--font-playfair",
  display: "swap",
});

const beVietnam = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-be-vietnam",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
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
    url: SITE_URL,
    siteName: "ThatSon Trails",
    title: "ThatSon Trails — Đặt Phòng Homestay & Trải Nghiệm Du Lịch An Giang",
    description:
      "Khám phá 15 Homestay chọn lọc, 15 trải nghiệm bản địa và bản đồ 12 điểm tham quan nổi tiếng tại 4 phân khu An Giang.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${playfair.variable} ${beVietnam.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen flex flex-col bg-[#f4efeb] text-[#2c2c2c] antialiased"
      >
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
