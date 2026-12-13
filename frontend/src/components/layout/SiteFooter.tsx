import Link from "next/link";
import { Compass, Mail, MapPin, ShieldCheck } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="bg-[#122a21] text-white/80 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Col 1: Brand */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/40 flex items-center justify-center text-[#f0d870]">
              <Compass className="w-5 h-5" />
            </span>
            <span className="font-serif text-xl font-bold text-[#f0d870]">
              AnGiangStay
            </span>
          </div>
          <p className="text-sm text-white/70 leading-relaxed">
            Nền tảng TMĐT O2O đặt phòng Homestay & trải nghiệm du lịch bản địa tại
            04 phân khu An Giang. Thanh toán PayOS VietQR, đối soát Escrow 85/15
            minh bạch.
          </p>
          <div className="flex items-center gap-2 text-xs text-[#f0d870]/90">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Hợp đồng điện tử PDF & QR xác thực tức thì</span>
          </div>
        </div>

        {/* Col 2: Khám Phá */}
        <div>
          <h3 className="font-serif text-white text-base font-semibold mb-4">
            Khám Phá
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/homestays" className="hover:text-[#f0d870] transition-colors">
                Tìm Homestay An Giang
              </Link>
            </li>
            <li>
              <Link href="/experiences" className="hover:text-[#f0d870] transition-colors">
                Trải nghiệm bản địa
              </Link>
            </li>
            <li>
              <Link href="/map" className="hover:text-[#f0d870] transition-colors">
                Bản đồ GPS tương tác
              </Link>
            </li>
            <li>
              <Link href="/blog" className="hover:text-[#f0d870] transition-colors">
                Cẩm nang du lịch Bảy Núi
              </Link>
            </li>
          </ul>
        </div>

        {/* Col 3: 04 Phân Khu */}
        <div>
          <h3 className="font-serif text-white text-base font-semibold mb-4">
            04 Phân Khu An Giang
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

        {/* Col 4: Đối Tác & Tài Khoản */}
        <div>
          <h3 className="font-serif text-white text-base font-semibold mb-4">
            Đối Tác & Vận Hành
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/host" className="hover:text-[#f0d870] transition-colors">
                Portal Chủ Homestay (Host)
              </Link>
            </li>
            <li>
              <Link href="/admin" className="hover:text-[#f0d870] transition-colors">
                Admin & Dashboard BI
              </Link>
            </li>
            <li>
              <Link href="/account" className="hover:text-[#f0d870] transition-colors">
                Quản lý đơn & Hợp đồng PDF
              </Link>
            </li>
            <li className="pt-2 flex items-center gap-2 text-xs text-white/60">
              <MapPin className="w-3.5 h-3.5 text-[#d4af37]" />
              <span>Tỉnh An Giang, Đồng bằng Sông Cửu Long</span>
            </li>
            <li className="flex items-center gap-2 text-xs text-white/60">
              <Mail className="w-3.5 h-3.5 text-[#d4af37]" />
              <span>support@angiangstay.vn</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/55">
          <p>© 2026 AnGiangStay / ThatSonLocal — Đồ án môn Thương mại điện tử (ECOM430984).</p>
          <p>
            Dữ liệu bản đồ ©{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="text-[#f0d870] hover:underline"
            >
              OpenStreetMap
            </a>{" "}
            contributors.
          </p>
        </div>
      </div>
    </footer>
  );
}
