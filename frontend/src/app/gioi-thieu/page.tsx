import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarCheck, FileCheck2, MapPinned, QrCode, ShieldCheck, Sparkles } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { FaqAccordion } from "@/components/seo/FaqAccordion";
import { SafeImage } from "@/components/ui/SafeImage";
import { jsonLd, toAbsoluteUrl } from "@/lib/format";
import { ALL_AN_GIANG_BANNER } from "@/lib/media";
import {
  ABOUT_FAQS,
  ALL_ZONE_SEO_PROFILES,
  BRAND_NAME,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildOrganizationJsonLd,
  DEFAULT_OG_IMAGE_SIZE,
} from "@/lib/seo";

const PAGE_URL = toAbsoluteUrl("/gioi-thieu");
const OG_IMG = toAbsoluteUrl(ALL_AN_GIANG_BANNER);

export const metadata: Metadata = {
  title: "Giới Thiệu ThatSon Trails (AnGiangStay) & Hỏi Đáp",
  description:
    "Tìm hiểu ThatSon Trails (AnGiangStay): đặt homestay & trải nghiệm An Giang với lịch phòng real-time, PayOS VietQR và hợp đồng điện tử QR.",
  keywords: [
    "ThatSon Trails là gì",
    "AnGiangStay",
    "Thất Sơn Trails An Giang",
    "đặt phòng homestay An Giang VietQR",
    "hợp đồng điện tử homestay An Giang",
    "hướng dẫn đặt phòng ThatSon Trails",
  ],
  alternates: { canonical: PAGE_URL },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: BRAND_NAME,
    title: "Giới Thiệu ThatSon Trails (AnGiangStay) | Đặt Phòng Homestay An Giang",
    description:
      "Kết nối 15+ homestay bản địa, 15 trải nghiệm địa phương và 12 danh thắng tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.",
    url: PAGE_URL,
    images: [
      {
        url: OG_IMG,
        width: DEFAULT_OG_IMAGE_SIZE.width,
        height: DEFAULT_OG_IMAGE_SIZE.height,
        alt: "Giới thiệu ThatSon Trails — AnGiangStay",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Giới Thiệu ThatSon Trails (AnGiangStay)",
    description:
      "Nền tảng đặt phòng homestay & trải nghiệm du lịch bản địa tại 4 phân khu An Giang.",
    images: [OG_IMG],
  },
};

const PILLARS = [
  {
    icon: CalendarCheck,
    title: "Lịch phòng 28 ngày Real-Time",
    desc: "Hiển thị chính xác ngày trống, đang giữ chỗ và đã đặt của từng phòng vật lý, loại bỏ hoàn toàn rủi ro trùng lịch.",
  },
  {
    icon: QrCode,
    title: "Thanh toán PayOS VietQR tức thì",
    desc: "Quét mã VietQR chuẩn ngân hàng Việt Nam với thời gian giữ chỗ 15 phút và tự động xác nhận đơn.",
  },
  {
    icon: FileCheck2,
    title: "Hợp đồng điện tử PDF & Mã QR",
    desc: "Mỗi đơn thành công đi kèm hợp đồng điện tử ký số toàn vẹn và mã QR để kiểm tra bất cứ lúc nào.",
  },
  {
    icon: MapPinned,
    title: "Bản đồ GPS 12 điểm tham quan",
    desc: "Tra cứu khoảng cách thực tế từ homestay đến Miếu Bà Chúa Xứ, Rừng Tràm Trà Sư, Hồ Tà Pạ và Chợ nổi Long Xuyên.",
  },
  {
    icon: Sparkles,
    title: "Đặt kèm trải nghiệm bản địa",
    desc: "Kết hợp đặt phòng cùng 15 trải nghiệm cùng người dân địa phương: xuồng Trà Sư, gà đốt Ô Thum, dệt thổ cẩm Làng Chăm.",
  },
  {
    icon: ShieldCheck,
    title: "Minh bạch cho Khách & Chủ nhà",
    desc: "Bảng giá linh hoạt rõ ràng từng đêm, chính sách hoàn hủy công khai và đối soát 85% doanh thu cho chủ homestay.",
  },
];

export default function AboutPage() {
  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "AboutPage",
      name: "Giới thiệu ThatSon Trails (AnGiangStay)",
      description:
        "Thông tin nền tảng TMĐT đặt phòng homestay và trải nghiệm du lịch bản địa An Giang — ThatSon Trails (AnGiangStay).",
      url: PAGE_URL,
      inLanguage: "vi-VN",
      mainEntity: {
        "@type": "Organization",
        "@id": `${toAbsoluteUrl("/")}#organization`,
        name: BRAND_NAME,
        url: toAbsoluteUrl("/"),
      },
    },
    buildOrganizationJsonLd(),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Giới thiệu & Hỏi đáp", path: "/gioi-thieu" },
    ]),
    buildFaqJsonLd(ABOUT_FAQS),
  ];

  return (
    <>
      {schemas.map((data, idx) => (
        <script
          key={`${data["@type"]}-${idx}`}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
        />
      ))}
      <SiteHeader />

      <section className="relative bg-[#122a21] pt-32 pb-16 px-4 text-white overflow-hidden">
        <SafeImage
          src={ALL_AN_GIANG_BANNER}
          alt="Toàn cảnh miền Bảy Núi An Giang — ThatSon Trails"
          priority
          fetchPriority="high"
          sizes="100vw"
          className="object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#122a21]/80 via-[#1c3d31]/80 to-[#122a21]" />
        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-4">
          <nav
            aria-label="Breadcrumb"
            className="text-xs text-white/85 flex items-center justify-center gap-1.5"
          >
            <Link href="/" className="inline-flex items-center min-h-[28px] py-1 px-1 hover:text-[#f0d870]">
              Trang chủ
            </Link>
            <span aria-hidden="true">/</span>
            <span className="inline-flex items-center min-h-[28px] py-1 px-1 text-[#f0d870] font-semibold">
              Giới thiệu & Hỏi đáp
            </span>
          </nav>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white leading-tight">
            Về ThatSon Trails <span className="italic text-[#f0d870]">(AnGiangStay)</span>
          </h1>
          <p className="text-sm sm:text-base text-white/85 max-w-2xl mx-auto leading-relaxed">
            ThatSon Trails (Thất Sơn Trails / AnGiangStay — An Giang Stay) là nền tảng thương mại
            điện tử O2O kết nối du khách với hệ thống homestay chọn lọc, bản đồ GPS điểm tham quan
            và trải nghiệm du lịch bản địa tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên (tỉnh An
            Giang).
          </p>
        </div>
      </section>

      <main className="flex-1 bg-[#f4efeb] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {PILLARS.map((item) => (
              <div
                key={item.title}
                className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm space-y-3"
              >
                <div className="w-11 h-11 rounded-xl bg-[#1c3d31] text-[#f0d870] flex items-center justify-center">
                  <item.icon className="w-5 h-5" />
                </div>
                <h2 className="font-serif text-xl font-bold text-[#1c3d31]">{item.title}</h2>
                <p className="text-sm text-[#4b5563] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </section>

          <section className="bg-white rounded-2xl p-6 sm:p-8 border border-black/5 shadow-sm space-y-6">
            <div className="space-y-2">
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1c3d31]">
                04 Phân Khu Du Lịch Trọng Điểm Trên ThatSon Trails
              </h2>
              <p className="text-sm text-[#4b5563]">
                Chọn phân khu để xem danh sách homestay, điểm tham quan, đặc sản và kinh nghiệm du
                lịch chi tiết.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {ALL_ZONE_SEO_PROFILES.map((z) => (
                <Link
                  key={z.slug}
                  href={`/khu-vuc/${z.slug}`}
                  className="group p-4 rounded-xl bg-[#f4efeb]/70 hover:bg-[#1c3d31] hover:text-white border border-[#1c3d31]/10 transition-colors space-y-2"
                >
                  <h3 className="font-serif text-lg font-bold text-[#1c3d31] group-hover:text-[#f0d870]">
                    {z.name}
                  </h3>
                  <p className="text-xs text-[#4b5563] group-hover:text-white/80 line-clamp-2">
                    {z.typicalPrice}
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1c3d31] group-hover:text-[#f0d870]">
                    Xem cẩm nang khu vực <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <FaqAccordion
            title="Giải Đáp Chi Tiết Về Đặt Phòng & Hợp Tác Trên ThatSon Trails"
            subtitle="Mọi thông tin về thanh toán PayOS VietQR, lịch trống phòng, hợp đồng điện tử và chính sách dành cho du khách lẫn chủ homestay An Giang."
            items={ABOUT_FAQS}
          />

          <section className="bg-[#1c3d31] rounded-3xl p-8 sm:p-10 text-white flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-white">
                Sẵn Sàng Cho Hành Trình Khám Phá Miền Bảy Núi?
              </h2>
              <p className="text-sm text-white/80">
                Xem ngay danh sách homestay trống phòng hoặc khám phá bản đồ 12 điểm tham quan nổi
                tiếng nhất An Giang.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link href="/homestays" className="ag-btn-gold px-6 py-3 text-sm">
                Tìm phòng Homestay
              </Link>
              <Link
                href="/register?role=HOST"
                className="px-6 py-3 rounded-full border border-white/40 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Đăng ký Chủ Homestay
              </Link>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
