import Link from "next/link";
import { Mail, MapPin } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

const COLUMNS: [string, [string, string][]][] = [
  [
    "Khám Phá",
    [
      ["/homestays", "Homestay An Giang"],
      ["/experiences", "Trải nghiệm bản địa"],
      ["/map", "Bản đồ du lịch GPS"],
      ["/blog", "Cẩm nang du lịch"],
      ["/gioi-thieu", "Giới thiệu & Hỏi đáp"],
    ],
  ],
  [
    "Khu Vực An Giang",
    [
      ["/khu-vuc/chau-doc", "Châu Đốc — Núi Sam"],
      ["/khu-vuc/tinh-bien", "Tịnh Biên — Rừng Tràm Trà Sư"],
      ["/khu-vuc/tri-ton", "Tri Tôn — Hồ Tà Pạ & Thất Sơn"],
      ["/khu-vuc/long-xuyen", "Long Xuyên — Cù Lao Ông Hổ"],
    ],
  ],
];
const CONTACTS = [
  [MapPin, "An Giang, Việt Nam"],
  [Mail, "support@thatsontrails.vn"],
] as const;

export function SiteFooter() {
  const heading = "font-serif text-white text-base font-semibold mb-3.5";
  const linkCls = "inline-block py-0.5 hover:text-[#f0d870] transition-colors";
  return (
    <footer className="bg-[#122a21] text-white/85 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-3">
          <Link href="/" className="inline-block">
            <BrandLogo variant="light" layout="horizontal" />
          </Link>
          <p className="text-sm text-white/80 leading-relaxed">
            ThatSon Trails (Thất Sơn Trails / AnGiangStay — An Giang Stay): Đặt phòng Homestay và
            trải nghiệm du lịch bản địa tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.
          </p>
        </div>

        {COLUMNS.map(([title, links]) => (
          <div key={title}>
            <h2 className={heading}>{title}</h2>
            <ul className="space-y-2 text-sm">
              {links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className={linkCls}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <h2 className={heading}>Tài Khoản & Liên Hệ</h2>
          <ul className="space-y-2 text-sm">
            {(
              [
                ["/account", "Đơn đặt phòng của tôi"],
                ["/host", "Dành cho chủ nhà"],
              ] as const
            ).map(([href, label]) => (
              <li key={href}>
                <Link href={href} className={linkCls}>
                  {label}
                </Link>
              </li>
            ))}
            {CONTACTS.map(([Icon, text], i) => (
              <li
                key={text}
                className={`${i === 0 ? "pt-1 " : ""}flex items-center gap-2 text-sm text-white/80`}
              >
                <Icon className="w-4 h-4 text-[#d4af37] shrink-0" aria-hidden="true" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-white/75">
          <span>© 2026 ThatSon Trails (AnGiangStay) — Du lịch bản địa An Giang.</span>
          <a href="/feed.xml" className="py-1 hover:text-[#f0d870] transition-colors">
            RSS Feed
          </a>
        </div>
      </div>
    </footer>
  );
}
