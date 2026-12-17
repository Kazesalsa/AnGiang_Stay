import Link from "next/link";
import { Mail, MapPin } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

export function SiteFooter() {
  return (
    <footer className="bg-[#122a21] text-white/80 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-3">
          <Link href="/" className="inline-block">
            <BrandLogo variant="light" layout="horizontal" />
          </Link>
          <p className="text-sm text-white/70 leading-relaxed">
            Đặt phòng Homestay và trải nghiệm du lịch bản địa tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.
          </p>
        </div>

        <div>
          <h3 className="font-serif text-white text-base font-semibold mb-3.5">
            Khám Phá
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/homestays" className="hover:text-[#f0d870] transition-colors">
                Homestay An Giang
              </Link>
            </li>
            <li>
              <Link href="/experiences" className="hover:text-[#f0d870] transition-colors">
                Trải nghiệm bản địa
              </Link>
            </li>
            <li>
              <Link href="/map" className="hover:text-[#f0d870] transition-colors">
                Bản đồ du lịch
              </Link>
            </li>
            <li>
              <Link href="/blog" className="hover:text-[#f0d870] transition-colors">
                Cẩm nang du lịch
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-serif text-white text-base font-semibold mb-3.5">
            Khu Vực
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link
                href="/homestays?zoneCode=CHAU_DOC"
                className="hover:text-[#f0d870] transition-colors"
              >
                Châu Đốc — Núi Sam
              </Link>
            </li>
            <li>
              <Link
                href="/homestays?zoneCode=TINH_BIEN"
                className="hover:text-[#f0d870] transition-colors"
              >
                Tịnh Biên — Rừng Tràm Trà Sư
              </Link>
            </li>
            <li>
              <Link
                href="/homestays?zoneCode=TRI_TON"
                className="hover:text-[#f0d870] transition-colors"
              >
                Tri Tôn — Hồ Tà Pạ & Thất Sơn
              </Link>
            </li>
            <li>
              <Link
                href="/homestays?zoneCode=LONG_XUYEN"
                className="hover:text-[#f0d870] transition-colors"
              >
                Long Xuyên — Cù Lao Ông Hổ
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-serif text-white text-base font-semibold mb-3.5">
            Tài Khoản & Liên Hệ
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/account" className="hover:text-[#f0d870] transition-colors">
                Đơn đặt phòng của tôi
              </Link>
            </li>
            <li>
              <Link href="/host" className="hover:text-[#f0d870] transition-colors">
                Dành cho chủ nhà
              </Link>
            </li>
            <li className="pt-1 flex items-center gap-2 text-sm text-white/70">
              <MapPin className="w-4 h-4 text-[#d4af37] shrink-0" />
              <span>An Giang, Việt Nam</span>
            </li>
            <li className="flex items-center gap-2 text-sm text-white/70">
              <Mail className="w-4 h-4 text-[#d4af37] shrink-0" />
              <span>support@thatsontrails.vn</span>
            </li>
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
