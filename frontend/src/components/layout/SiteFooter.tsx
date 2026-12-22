import Link from "next/link";
import { Mail, MapPin } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

const COLUMNS: [string, [string, string][]][] = [
  [
    "Khám Phá",
    [
      ["/homestays", "Homestay An Giang"],
      ["/experiences", "Trải nghiệm bản địa"],
      ["/map", "Bản đồ du lịch"],
      ["/blog", "Cẩm nang du lịch"],
    ],
  ],
  [
    "Khu Vực",
    [
      ["/homestays?zoneCode=CHAU_DOC", "Châu Đốc — Núi Sam"],
      ["/homestays?zoneCode=TINH_BIEN", "Tịnh Biên — Rừng Tràm Trà Sư"],
      ["/homestays?zoneCode=TRI_TON", "Tri Tôn — Hồ Tà Pạ & Thất Sơn"],
      ["/homestays?zoneCode=LONG_XUYEN", "Long Xuyên — Cù Lao Ông Hổ"],
    ],
  ],
];
const CONTACTS = [
  [MapPin, "An Giang, Việt Nam"],
  [Mail, "support@thatsontrails.vn"],
] as const;

export function SiteFooter() {
  const heading = "font-serif text-white text-base font-semibold mb-3.5";
  const linkCls = "hover:text-[#f0d870] transition-colors";
  return (
    <footer className="bg-[#122a21] text-white/80 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-3">
          <Link href="/" className="inline-block">
            <BrandLogo variant="light" layout="horizontal" />
          </Link>
          <p className="text-sm text-white/70 leading-relaxed">
            Đặt phòng Homestay và trải nghiệm du lịch bản địa tại Châu Đốc, Tịnh Biên, Tri Tôn và
            Long Xuyên.
          </p>
        </div>

        {COLUMNS.map(([title, links]) => (
          <div key={title}>
            <h3 className={heading}>{title}</h3>
            <ul className="space-y-2.5 text-sm">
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
          <h3 className={heading}>Tài Khoản & Liên Hệ</h3>
          <ul className="space-y-2.5 text-sm">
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
                className={`${i === 0 ? "pt-1 " : ""}flex items-center gap-2 text-sm text-white/70`}
              >
                <Icon className="w-4 h-4 text-[#d4af37] shrink-0" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 text-xs text-white/55">
          © 2026 ThatSon Trails.
        </div>
      </div>
    </footer>
  );
}
