import { formatVnd, SITE_URL, toAbsoluteUrl, ZONE_META } from "@/lib/format";
import {
  ALL_AN_GIANG_BANNER,
  getBlogImage,
  getExperienceImage,
  getHomestayAddress,
  getHomestayDescription,
  getHomestayGallery,
  getHomestayImage,
  ZONE_IMAGES,
} from "@/lib/media";
import type { Attraction, BlogPost, Experience, HomestayDetail, Review, ZoneCode } from "@/types/api";

export const BRAND_NAME = "ThatSon Trails";
export const BRAND_ALTERNATE_NAMES = [
  "Thất Sơn Trails",
  "AnGiangStay",
  "An Giang Stay",
  "ThatSon Trails An Giang",
];
export const BRAND_TAGLINE = "Đặt Phòng Homestay & Trải Nghiệm Du Lịch Bản Địa An Giang";
export const BRAND_EMAIL = "support@thatsontrails.vn";
export const BRAND_GITHUB_URL = "https://github.com/Kazesalsa/AnGiang_Stay";
export const BRAND_SOCIAL_URLS = [
  BRAND_GITHUB_URL,
  "https://dev.to/thatsontrails",
  "https://thatsontrails.hashnode.dev",
  "https://hashnode.com/@thatsontrails",
];
export const ZONE_POSTAL_CODES: Record<ZoneCode, string> = {
  CHAU_DOC: "881000",
  TINH_BIEN: "882000",
  TRI_TON: "882400",
  LONG_XUYEN: "880000",
};
export const INDEXNOW_KEY = "7a9f4c2e8b1d4a6f9e3c5b7d2a8f1e4c";
export const DEFAULT_OG_IMAGE_PATH = ALL_AN_GIANG_BANNER;
export const DEFAULT_OG_IMAGE_SIZE = { width: 1440, height: 640 } as const;
export const DEFAULT_LOGO_PATH = "/logo-dark.png";
export const DEFAULT_LOGO_SIZE = { width: 860, height: 354 } as const;

/** Mẫu User-Agent cho công cụ tìm kiếm, GSC Live Test, AI search & xem trước mạng xã hội (không bật màn hình intro che LCP). */
export const BOT_UA_PATTERN =
  "Lighthouse|HeadlessChrome|Googlebot|Google-InspectionTool|GoogleOther|Bingbot|Slurp|DuckDuckBot|Baiduspider|YandexBot|Applebot|facebookexternalhit|Twitterbot|LinkedInBot|Zalo|SemrushBot|AhrefsBot|OAI-SearchBot|PerplexityBot|ClaudeBot";

/** Chuẩn hóa chuỗi ngày/giờ (Spring LocalDateTime) sang ISO-8601 có múi giờ +07:00 cho JSON-LD / OpenGraph. */
export function toVnIsoDateTime(raw?: string | null, fallback?: string): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return fallback;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?$/.test(trimmed)) {
    const normalized = trimmed.replace(" ", "T").replace(/\.\d+$/, "");
    const withSec = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(normalized)
      ? `${normalized}:00`
      : normalized;
    return `${withSec}+07:00`;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.toISOString();
}

/** Trả kích thước gốc đã biết cho ảnh cục bộ trong public/images/ để điền og:image:width / height. */
export function getKnownImageSize(imagePath: string): { width: number; height: number } | undefined {
  if (!imagePath) return undefined;
  let pathOnly = imagePath;
  if (/^https?:\/\//i.test(imagePath)) {
    try {
      pathOnly = new URL(imagePath).pathname;
    } catch {
      return undefined;
    }
  }
  if (pathOnly.startsWith("/images/homestays/")) return { width: 1200, height: 800 };
  if (pathOnly === "/images/an-giang/banner-all-an-giang.jpg") return DEFAULT_OG_IMAGE_SIZE;
  if (pathOnly.startsWith("/images/an-giang/hero-sunset-river-")) return { width: 1344, height: 756 };
  if (pathOnly.startsWith("/images/an-giang/zone-")) return { width: 1280, height: 720 };
  if (pathOnly.startsWith("/images/an-giang/")) return { width: 960, height: 600 };
  return undefined;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface ZoneSeoProfile {
  slug: string;
  code: ZoneCode;
  name: string;
  shortName: string;
  h1: string;
  title: string;
  description: string;
  keywords: string[];
  heroImage: string;
  heroImageSize: { width: number; height: number };
  center: [number, number];
  bestTime: string;
  typicalPrice: string;
  idealFor: string;
  introParagraphs: string[];
  highlightsList: { title: string; detail: string }[];
  localSpecialties: string[];
  faqs: FaqItem[];
  blogMatchTerms: string[];
}

export const ZONE_SEO_PROFILES: Record<string, ZoneSeoProfile> = {
  "chau-doc": {
    slug: "chau-doc",
    code: "CHAU_DOC",
    name: ZONE_META.CHAU_DOC.label,
    shortName: "Châu Đốc",
    h1: "Homestay Châu Đốc — Núi Sam & Miếu Bà Chúa Xứ",
    title: "Homestay Châu Đốc — Núi Sam & Gần Miếu Bà",
    description:
      "Đặt homestay Châu Đốc gần Miếu Bà Chúa Xứ Núi Sam, Chùa Tây An, Làng Chăm Châu Giang. Lịch trống real-time, giá minh bạch, thanh toán PayOS VietQR.",
    keywords: [
      "homestay Châu Đốc",
      "homestay Núi Sam",
      "đặt phòng gần Miếu Bà Chúa Xứ",
      "homestay Châu Đốc An Giang",
      "du lịch Châu Đốc Làng Chăm",
      "ThatSon Trails Châu Đốc",
    ],
    heroImage: ZONE_IMAGES.CHAU_DOC,
    heroImageSize: { width: 1280, height: 720 },
    center: ZONE_META.CHAU_DOC.center,
    bestTime: "Tháng 1 – Tháng 5 (mùa hành hương Vía Bà) & Tháng 9 – Tháng 11 (mùa nước nổi)",
    typicalPrice: "520.000 – 1.250.000 ₫ / đêm",
    idealFor: "Gia đình đi lễ Vía Bà, cặp đôi nghỉ dưỡng view Núi Sam, nhóm bạn khám phá sông Hậu",
    introParagraphs: [
      "Châu Đốc là cửa ngõ du lịch tâm linh và văn hóa nổi tiếng bậc nhất của tỉnh An Giang. Nơi đây hội tụ quần thể danh thắng Núi Sam linh thiêng với Miếu Bà Chúa Xứ, Chùa Tây An cổ tự, Lăng Thoại Ngọc Hầu và dòng sông Hậu hiền hòa nối sang Làng Chăm Châu Giang.",
      "Trên ThatSon Trails (AnGiangStay), bạn có thể dễ dàng chọn lọc các homestay gần chân Núi Sam hoặc trung tâm Châu Đốc với lịch trống cập nhật theo thời gian thực, giá phòng hiển thị rõ theo ngày thường và mùa lễ hội, kèm dịch vụ đặt trải nghiệm tham quan làng bè và ẩm thực bún cá bản địa.",
    ],
    highlightsList: [
      {
        title: "Quần thể di tích Núi Sam",
        detail: "Viếng Miếu Bà Chúa Xứ, Chùa Tây An và ngắm hoàng hôn từ đỉnh Núi Sam.",
      },
      {
        title: "Văn hóa Làng Chăm Châu Giang",
        detail: "Qua phà thăm thánh đường Hồi giáo Mubarak, tìm hiểu nghề dệt thổ cẩm truyền thống.",
      },
      {
        title: "Làng bè ngã ba sông Châu Đốc",
        detail: "Đi thuyền ngắm những ngôi nhà nổi nuôi cá và cảm nhận nhịp sống sông nước miền Tây.",
      },
    ],
    localSpecialties: [
      "Bún cá Châu Đốc",
      "Lẩu mắm & mắm cá linh, cá sặc",
      "Bánh bò thốt nốt nướng",
      "Tung lò mò (lạp xưởng bò Chăm)",
    ],
    faqs: [
      {
        question: "Nên đặt homestay Châu Đốc trước bao lâu vào mùa lễ hội Vía Bà Chúa Xứ?",
        answer:
          "Cao điểm lễ hội Vía Bà (tháng 4 âm lịch) và các dịp cuối tuần, các homestay gần Núi Sam thường kín phòng sớm. Bạn nên kiểm tra lịch trống và đặt trước 2–3 tuần trên ThatSon Trails để giữ mức giá tốt và phòng ưng ý.",
      },
      {
        question: "Ở Châu Đốc nên chọn homestay gần Núi Sam hay khu trung tâm?",
        answer:
          "Nếu ưu tiên đi lễ Miếu Bà sáng sớm và không gian yên tĩnh, hãy chọn khu vực phường Núi Sam. Nếu muốn thuận tiện dạo chợ đêm, ăn bún cá và sang phà Làng Chăm Châu Giang, các homestay tại trung tâm TP. Châu Đốc sẽ rất phù hợp.",
      },
      {
        question: "Đặt phòng homestay Châu Đốc trên ThatSon Trails có hợp đồng và xác nhận ngay không?",
        answer:
          "Có. Ngay sau khi thanh toán qua cổng PayOS VietQR, đơn đặt phòng được xác nhận tức thì kèm hợp đồng điện tử PDF có chữ ký số và mã QR xác thực.",
      },
    ],
    blogMatchTerms: ["via-ba", "vía bà", "nui-sam", "núi sam", "chau-doc", "châu đốc", "cham"],
  },
  "tinh-bien": {
    slug: "tinh-bien",
    code: "TINH_BIEN",
    name: ZONE_META.TINH_BIEN.label,
    shortName: "Tịnh Biên",
    h1: "Homestay Tịnh Biên — Rừng Tràm Trà Sư & Núi Cấm",
    title: "Homestay Tịnh Biên — Rừng Tràm Trà Sư & Núi Cấm",
    description:
      "Đặt homestay Tịnh Biên gần Rừng Tràm Trà Sư, Thiên Cấm Sơn (Núi Cấm) và chợ cửa khẩu. Đặt kèm tour xuồng ba lá, săn mây trên ThatSon Trails.",
    keywords: [
      "homestay Tịnh Biên",
      "homestay Rừng Tràm Trà Sư",
      "homestay Núi Cấm",
      "camping Thiên Cấm Sơn",
      "du lịch Tịnh Biên An Giang",
      "ThatSon Trails Tịnh Biên",
    ],
    heroImage: ZONE_IMAGES.TINH_BIEN,
    heroImageSize: { width: 1280, height: 720 },
    center: ZONE_META.TINH_BIEN.center,
    bestTime: "Tháng 8 – Tháng 11 (mùa nước nổi Trà Sư xanh ngát) & Tháng 12 – Tháng 4 (săn mây Núi Cấm)",
    typicalPrice: "480.000 – 980.000 ₫ / đêm",
    idealFor: "Người yêu thiên nhiên sinh thái, gia đình nghỉ dưỡng cuối tuần, nhóm bạn cắm trại săn mây",
    introParagraphs: [
      "Tịnh Biên mang trong mình hai biểu tượng sinh thái đặc sắc nhất vùng Thất Sơn: Rừng Tràm Trà Sư với thảm bèo cám xanh mướt trải dài dưới tán rừng ngập nước và Núi Cấm (Thiên Cấm Sơn) — nóc nhà miền Tây mát mẻ quanh năm.",
      "Đặt homestay Tịnh Biên qua ThatSon Trails (AnGiangStay), du khách dễ dàng lựa chọn từ nhà vườn sinh thái gần Trà Sư đến bungalow và khu cắm trại săn mây trên sườn Núi Cấm, đồng thời đặt kèm tour xuồng ba lá xuyên rừng tràm và trải nghiệm nấu đường thốt nốt truyền thống.",
    ],
    highlightsList: [
      {
        title: "Rừng Tràm Trà Sư & Cầu tre vạn bước",
        detail: "Ngồi xuồng ba lá len lỏi qua thảm bèo xanh, ngắm hàng trăm loài chim nước lúc bình minh.",
      },
      {
        title: "Thiên Cấm Sơn (Núi Cấm)",
        detail: "Đón khí hậu se lạnh trên độ cao hơn 700m, viếng Chùa Vạn Linh và tượng Phật Di Lặc.",
      },
      {
        title: "Chợ cửa khẩu Tịnh Biên & làng đường thốt nốt",
        detail: "Trải nghiệm giao thương biên giới Việt Nam – Campuchia và thưởng thức nước thốt nốt tươi.",
      },
    ],
    localSpecialties: [
      "Cá lóc nướng trui cuốn lá sen non",
      "Bánh xèo rau rừng Núi Cấm",
      "Đường thốt nốt & chè thốt nốt Tịnh Biên",
      "Lẩu cá linh bông điên điển mùa nước nổi",
    ],
    faqs: [
      {
        question: "Đi Rừng Tràm Trà Sư vào thời điểm nào đẹp nhất trong năm?",
        answer:
          "Từ tháng 8 đến tháng 11 dương lịch là mùa nước nổi, bèo xanh phủ kín mặt kênh và chim cò về làm tổ đông nhất. Tuy nhiên, Trà Sư mở cửa quanh năm và mỗi buổi sáng sớm từ 7h–9h đều có ánh nắng xuyên rừng rất đẹp.",
      },
      {
        question: "Có homestay nào ngay trên Núi Cấm hoặc gần Rừng Tràm Trà Sư không?",
        answer:
          "Trên ThatSon Trails có đầy đủ cả hai lựa chọn: Hương Tràm Homestay ngay gần Rừng Tràm Trà Sư và các homestay/camping trên Núi Cấm như Nhà Của Mây, Phú Sĩ Homestay, Thiên Cấm Sơn Camping.",
      },
      {
        question: "Có thể đặt kèm vé xuồng rừng tràm hoặc tour săn mây cùng phòng homestay không?",
        answer:
          "Được. Khi chọn phòng tại bất kỳ homestay Tịnh Biên nào, bạn có thể tích chọn thêm trải nghiệm bản địa ngay trong khung đặt phòng và thanh toán gộp một lần.",
      },
    ],
    blogMatchTerms: ["tra-su", "trà sư", "rung-tram", "nui-cam", "núi cấm", "tinh-bien", "tịnh biên"],
  },
  "tri-ton": {
    slug: "tri-ton",
    code: "TRI_TON",
    name: ZONE_META.TRI_TON.label,
    shortName: "Tri Tôn",
    h1: "Homestay Tri Tôn — Hồ Tà Pạ & Cánh Đồng Thốt Nốt",
    title: "Homestay Tri Tôn — Hồ Tà Pạ & Đồng Thốt Nốt",
    description:
      "Tổng hợp homestay Tri Tôn gần Hồ Tà Pạ, cánh đồng thốt nốt, đồi Tức Dụp và hồ Ô Thum. Nghỉ dưỡng yên bình, gà đốt lá chúc cùng ThatSon Trails.",
    keywords: [
      "homestay Tri Tôn",
      "homestay Hồ Tà Pạ",
      "homestay cánh đồng thốt nốt",
      "du lịch Tri Tôn An Giang",
      "gà đốt Ô Thum Tri Tôn",
      "ThatSon Trails Tri Tôn",
    ],
    heroImage: ZONE_IMAGES.TRI_TON,
    heroImageSize: { width: 960, height: 600 },
    center: ZONE_META.TRI_TON.center,
    bestTime: "Tháng 10 – Tháng 12 (mùa lúa chín vàng dưới chân đồi Tà Pạ) & Tháng 3 – Tháng 5",
    typicalPrice: "460.000 – 850.000 ₫ / đêm",
    idealFor: "Tín đồ nhiếp ảnh, nhóm bạn trẻ khám phá Thất Sơn, du khách yêu văn hóa Khmer",
    introParagraphs: [
      "Tri Tôn là trái tim của vùng Bảy Núi với khung cảnh thiên nhiên nên thơ hiếm có ở đồng bằng sông Cửu Long: hồ Tà Pạ xanh màu ngọc bích trên sườn đồi, những hàng cây thốt nốt vươn cao giữa đồng lúa bát ngát và các ngôi chùa Khmer mang kiến trúc tinh xảo.",
      "Lựa chọn homestay Tri Tôn trên ThatSon Trails (AnGiangStay), bạn sẽ dễ dàng di chuyển đến Đồi Tà Pạ lúc bình minh, ghé hồ Ô Thum thưởng thức món gà đốt lá chúc trứ danh và tham quan di tích lịch sử Đồi Tức Dụp mà không lo hết phòng dịp cuối tuần.",
    ],
    highlightsList: [
      {
        title: "Hồ Tà Pạ & Chùa Tà Pạ",
        detail: "Hồ nước trong xanh tựa tuyệt tình cốc miền Tây và tầm nhìn toàn cảnh cánh đồng Tà Pạ.",
      },
      {
        title: "Cánh đồng thốt nốt & Phum Sóc Khmer",
        detail: "Đạp xe qua đường làng yên bình, check-in cây thốt nốt trái tim và các ngôi chùa Khmer cổ.",
      },
      {
        title: "Đồi Tức Dụp & Hồ Ô Thum",
        detail: "Khám phá căn cứ lịch sử huyền thoại và thưởng thức ẩm thực gà đốt lá chúc đặc trưng.",
      },
    ],
    localSpecialties: [
      "Gà đốt lá chúc Ô Thum",
      "Cháo bò Tri Tôn & gỏi đu đủ đâm Khmer",
      "Nước thốt nốt tươi & bánh bò thốt nốt",
      "Ếch nướng nhồi thịt kiểu Khmer",
    ],
    faqs: [
      {
        question: "Đi Tri Tôn 2 ngày 1 đêm nên kết hợp những điểm nào gần homestay?",
        answer:
          "Ngày 1 bạn có thể nhận phòng tại Tri Tôn, ghé hồ Ô Thum ăn gà đốt và chụp hoàng hôn cánh đồng thốt nốt. Sáng ngày 2 lên Hồ Tà Pạ, Chùa Tà Pạ và tham quan Đồi Tức Dụp trước khi trả phòng.",
      },
      {
        question: "Mùa lúa chín Tà Pạ đẹp nhất vào tháng mấy?",
        answer:
          "Cánh đồng Tà Pạ thường rực rỡ nhất vào khoảng cuối tháng 10 đến tháng 11 dương lịch (và vụ lúa tháng 3–4), khi những thửa ruộng đan xen mảng xanh và vàng óng dưới chân núi.",
      },
      {
        question: "Giá phòng homestay tại Tri Tôn trên ThatSon Trails khoảng bao nhiêu?",
        answer:
          "Giá phòng tham khảo từ 460.000 ₫/đêm với các lựa chọn nổi bật như Th'Nốt Homestay, Windy Hill Homestay Núi Tô và Tuyết Anh Homestay, hiển thị minh bạch từng đêm trước khi đặt.",
      },
    ],
    blogMatchTerms: ["ta-pa", "tà pạ", "thot-not", "thốt nốt", "tri-ton", "tri tôn", "tuc-dup"],
  },
  "long-xuyen": {
    slug: "long-xuyen",
    code: "LONG_XUYEN",
    name: ZONE_META.LONG_XUYEN.label,
    shortName: "Long Xuyên",
    h1: "Homestay Long Xuyên — Cù Lao Ông Hổ & Chợ Nổi",
    title: "Homestay Long Xuyên — Cù Lao Ông Hổ & Chợ Nổi",
    description:
      "Đặt homestay Long Xuyên trung tâm và nhà vườn Cù Lao Ông Hổ gần Chợ nổi Long Xuyên, Khu lưu niệm Bác Tôn. Lịch trống real-time, giá tốt.",
    keywords: [
      "homestay Long Xuyên",
      "homestay Cù Lao Ông Hổ",
      "chợ nổi Long Xuyên",
      "đặt phòng Long Xuyên An Giang",
      "du lịch Long Xuyên tự túc",
      "ThatSon Trails Long Xuyên",
    ],
    heroImage: ZONE_IMAGES.LONG_XUYEN,
    heroImageSize: { width: 1280, height: 720 },
    center: ZONE_META.LONG_XUYEN.center,
    bestTime: "Quanh năm; lý tưởng nhất từ Tháng 12 – Tháng 6 thời tiết nắng ráo, vườn trái cây trĩu quả",
    typicalPrice: "450.000 – 920.000 ₫ / đêm",
    idealFor: "Khách công tác, cặp đôi, gia đình thích nghỉ dưỡng miệt vườn cù lao & khám phá ẩm thực phố thị",
    introParagraphs: [
      "TP. Long Xuyên là trung tâm kinh tế – văn hóa năng động bên bờ sông Hậu, đồng thời vẫn lưu giữ trọn vẹn nét bình dị miền Tây với Chợ nổi Long Xuyên mộc mạc lúc tinh mơ và Cù Lao Ông Hổ (xã Mỹ Hòa Hưng) xanh mát vườn cây ăn trái.",
      "Trên ThatSon Trails (AnGiangStay), du khách có thể chọn lưu trú tại homestay vườn sinh thái Cù Lao Ông Hổ để đạp xe qua những con đường làng rợp bóng cây, hoặc chọn căn hộ/homestay hiện đại tại trung tâm Long Xuyên để tiện thưởng thức cơm tấm Long Xuyên và di chuyển tới các vùng Bảy Núi.",
    ],
    highlightsList: [
      {
        title: "Chợ nổi Long Xuyên lúc bình minh",
        detail: "Đi ghe từ 5h30 sáng thưởng thức hủ tiếu, cà phê trên sông và ngắm ghe nông sản tấp nập.",
      },
      {
        title: "Cù Lao Ông Hổ & Khu lưu niệm Chủ tịch Tôn Đức Thắng",
        detail: "Đi phà Ô Môi sang cù lao, đạp xe quanh vườn xoài, mận và tìm hiểu di sản lịch sử.",
      },
      {
        title: "Ẩm thực đêm & Bảo tàng tỉnh An Giang",
        detail: "Khám phá văn hóa Óc Eo và thưởng thức cơm tấm, bánh tầm bì, chè miền Tây về đêm.",
      },
    ],
    localSpecialties: [
      "Cơm tấm Long Xuyên sườn xắt nhỏ",
      "Bún cá & hủ tiếu ghe chợ nổi",
      "Bánh xèo, bánh khọt miền Tây",
      "Trái cây miệt vườn Cù Lao Ông Hổ",
    ],
    faqs: [
      {
        question: "Đi Chợ nổi Long Xuyên nên xuất phát lúc mấy giờ?",
        answer:
          "Chợ nổi Long Xuyên họp đông nhất từ 5h30 đến 7h30 sáng. Bạn nên đặt trước trải nghiệm ghe sáng chợ nổi kèm phòng homestay tại Long Xuyên để bến đò đón đúng giờ bình minh.",
      },
      {
        question: "Từ trung tâm TP. Long Xuyên sang Cù Lao Ông Hổ có tiện không?",
        answer:
          "Rất tiện lợi: bạn chỉ mất khoảng 10–15 phút đi phà Ô Môi từ trung tâm Long Xuyên là đặt chân tới xã Mỹ Hòa Hưng (Cù Lao Ông Hổ), có thể mang xe máy hoặc thuê xe đạp khám phá quanh đảo.",
      },
      {
        question: "Homestay Long Xuyên có phù hợp cho khách đi công tác hoặc cặp đôi không?",
        answer:
          "Có. Các lựa chọn như Mộc Homestay Marina và Lá Homestay Long Xuyên có Wi-Fi tốc độ cao, không gian hiện đại tại trung tâm; trong khi Trần Trung Nghĩa Homestay trên Cù Lao Ông Hổ phù hợp nghỉ dưỡng sinh thái.",
      },
    ],
    blogMatchTerms: ["cho-noi", "chợ nổi", "ong-ho", "ông hổ", "long-xuyen", "long xuyên"],
  },
};

export const ALL_ZONE_SEO_PROFILES: ZoneSeoProfile[] = [
  ZONE_SEO_PROFILES["chau-doc"],
  ZONE_SEO_PROFILES["tinh-bien"],
  ZONE_SEO_PROFILES["tri-ton"],
  ZONE_SEO_PROFILES["long-xuyen"],
];

const ZONE_CODE_TO_SLUG: Record<ZoneCode, string> = {
  CHAU_DOC: "chau-doc",
  TINH_BIEN: "tinh-bien",
  TRI_TON: "tri-ton",
  LONG_XUYEN: "long-xuyen",
};

export function getZoneSeoBySlug(slug: string): ZoneSeoProfile | null {
  return ZONE_SEO_PROFILES[slug.toLowerCase()] ?? null;
}

export function getZoneSeoByCode(code: ZoneCode): ZoneSeoProfile {
  return ZONE_SEO_PROFILES[ZONE_CODE_TO_SLUG[code]];
}

export function zonePath(code: ZoneCode): string {
  return `/khu-vuc/${ZONE_CODE_TO_SLUG[code]}`;
}

export function matchBlogsForZone(blogs: BlogPost[], profile: ZoneSeoProfile): BlogPost[] {
  const matched = blogs.filter((b) => {
    const hay = `${b.slug} ${b.title} ${b.metaDesc}`.toLowerCase();
    const byTerm = profile.blogMatchTerms.some((t) => hay.includes(t));
    const byHomestay = b.recommendedHomestays?.some((h) => h.zoneCode === profile.code);
    return byTerm || byHomestay;
  });
  return matched.length > 0 ? matched.slice(0, 3) : blogs.slice(0, 3);
}

export function matchZoneForBlog(post: BlogPost): ZoneSeoProfile | null {
  const hay = `${post.slug} ${post.title}`.toLowerCase();
  const titleMatches = ALL_ZONE_SEO_PROFILES.filter((z) =>
    z.blogMatchTerms.some((t) => hay.includes(t)),
  );
  if (titleMatches.length === 1) return titleMatches[0];
  if (titleMatches.length > 1) return null;

  const recZones = [
    ...new Set((post.recommendedHomestays ?? []).map((h) => h.zoneCode).filter(Boolean)),
  ];
  return recZones.length === 1 ? getZoneSeoByCode(recZones[0]) : null;
}

/** Tạo tiêu đề trang chi tiết homestay ngắn gọn, tránh lặp địa danh / vượt giới hạn SERP. */
export function buildHomestayTitle(name: string, zoneCode: ZoneCode): string {
  const shortZone = getZoneSeoByCode(zoneCode).shortName;
  const cleanName = name.trim();
  if (cleanName.toLowerCase().includes(shortZone.toLowerCase())) {
    return `${cleanName} — An Giang`;
  }
  return `${cleanName} — ${shortZone}`;
}

/** Cắt meta description gọn theo ranh giới từ (mặc định <= 158 ký tự cho Google SERP). */
export function truncateMetaDesc(raw: string, maxLen = 158): string {
  const clean = raw.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export const HOME_FAQS: FaqItem[] = [
  {
    question: "ThatSon Trails (Thất Sơn Trails / AnGiangStay) cung cấp đặt phòng homestay ở những khu vực nào?",
    answer:
      "ThatSon Trails (còn gọi là Thất Sơn Trails, AnGiangStay hay An Giang Stay) kết nối hệ thống homestay chọn lọc và trải nghiệm bản địa tại 4 phân khu du lịch trọng điểm của An Giang: Châu Đốc — Núi Sam, Tịnh Biên — Rừng Tràm Trà Sư & Núi Cấm, Tri Tôn — Hồ Tà Pạ & Thất Sơn, và Long Xuyên — Cù Lao Ông Hổ.",
  },
  {
    question: "Quy trình đặt phòng homestay An Giang và thanh toán trên ThatSon Trails như thế nào?",
    answer:
      "Bạn chỉ cần chọn homestay, kiểm tra lịch phòng trống theo từng ngày trên lịch 28 ngày real-time, chọn thêm trải nghiệm bản địa hoặc nhập mã ưu đãi (nếu có), sau đó thanh toán nhanh bằng VietQR qua cổng PayOS. Hệ thống giữ phòng an toàn trong 15 phút và xác nhận tức thì kèm hợp đồng điện tử PDF.",
  },
  {
    question: "Giá phòng homestay tại An Giang có minh bạch vào cuối tuần và mùa lễ hội không?",
    answer:
      "Có. ThatSon Trails áp dụng bảng giá linh hoạt hiển thị rõ từng đêm lưu trú (ngày thường, cuối tuần, mùa lễ Vía Bà, dịp lễ lớn) ngay tại bước xem trước giá trước khi bạn tạo đơn, hoàn toàn không phát sinh phụ phí ẩn.",
  },
  {
    question: "Tôi có thể đặt kèm trải nghiệm bản địa như xuồng Trà Sư hay gà đốt Ô Thum không?",
    answer:
      "Hoàn toàn được. Bạn có thể đặt kèm 15 trải nghiệm du lịch cùng người bản địa như chèo xuồng Rừng Tràm Trà Sư, săn mây Núi Cấm, dệt thổ cẩm Làng Chăm, thưởng thức gà đốt Ô Thum và đi ghe sáng Chợ nổi Long Xuyên ngay trong cùng một đơn đặt phòng.",
  },
  {
    question: "Hợp đồng điện tử và chính sách hủy phòng trên ThatSon Trails hoạt động ra sao?",
    answer:
      "Mỗi đơn thanh toán thành công đều được cấp hợp đồng điện tử có chữ ký số và mã QR xác thực toàn vẹn. Khách có thể chủ động theo dõi hoặc hủy đơn theo mốc thời gian trước giờ nhận phòng ngay trong mục Tài khoản & Đơn đặt phòng.",
  },
];

export const ABOUT_FAQS: FaqItem[] = [
  ...HOME_FAQS,
  {
    question: "Làm sao để kiểm tra khoảng cách từ homestay đến Miếu Bà, Trà Sư hay Hồ Tà Pạ?",
    answer:
      "Mỗi trang chi tiết homestay và trang Bản đồ du lịch (/map) đều tích hợp bản đồ GPS OpenStreetMap hiển thị tọa độ chính xác, khoảng cách ước tính đến 12 điểm tham quan nổi tiếng và nút chỉ đường trực tiếp qua Google Maps.",
  },
  {
    question: "Chủ homestay tại An Giang muốn hợp tác đăng phòng trên ThatSon Trails cần làm gì?",
    answer:
      "Chủ homestay có thể đăng ký tài khoản vai trò Chủ nhà (/register?role=HOST), tự tạo hồ sơ homestay, cấu hình hạng phòng, chủ động khóa/mở lịch từng phòng và nhận đối soát 85% doanh thu minh bạch sau khi khách hoàn tất lưu trú.",
  },
  {
    question: "ThatSon Trails, Thất Sơn Trails và AnGiangStay có phải là cùng một nền tảng không?",
    answer:
      "Đúng vậy. ThatSon Trails (tên gọi tiếng Việt Thất Sơn Trails, tên dự án AnGiangStay / An Giang Stay) là nền tảng thương mại điện tử đặt phòng homestay và trải nghiệm du lịch bản địa chuyên biệt cho tỉnh An Giang, vận hành tại địa chỉ thatsontrails.duckdns.org.",
  },
];

export function canonicalUrl(path: string): string {
  if (!path || path === "/") return SITE_URL ? `${SITE_URL}/` : "/";
  return toAbsoluteUrl(path);
}

export function websiteId(): string {
  return `${canonicalUrl("/")}#website`;
}

export function organizationId(): string {
  return `${canonicalUrl("/")}#organization`;
}

export function buildWebSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": websiteId(),
    name: BRAND_NAME,
    alternateName: BRAND_ALTERNATE_NAMES,
    description:
      "Nền tảng đặt phòng homestay và trải nghiệm du lịch bản địa tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên, An Giang.",
    url: canonicalUrl("/"),
    inLanguage: "vi-VN",
    publisher: { "@id": organizationId() },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${toAbsoluteUrl("/homestays")}?keyword={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "TravelAgency",
    "@id": organizationId(),
    name: BRAND_NAME,
    alternateName: BRAND_ALTERNATE_NAMES,
    url: canonicalUrl("/"),
    email: BRAND_EMAIL,
    sameAs: BRAND_SOCIAL_URLS,
    logo: {
      "@type": "ImageObject",
      url: toAbsoluteUrl(DEFAULT_LOGO_PATH),
      width: DEFAULT_LOGO_SIZE.width,
      height: DEFAULT_LOGO_SIZE.height,
    },
    image: toAbsoluteUrl(DEFAULT_OG_IMAGE_PATH),
    description:
      "ThatSon Trails (Thất Sơn Trails / AnGiangStay) — Nền tảng đặt phòng Homestay & trải nghiệm bản địa tại 4 phân khu du lịch An Giang: Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.",
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      email: BRAND_EMAIL,
      availableLanguage: ["Vietnamese", "English"],
    },
    knowsAbout: [
      "Du lịch An Giang",
      "Homestay Châu Đốc Núi Sam",
      "Rừng Tràm Trà Sư Tịnh Biên",
      "Hồ Tà Pạ Tri Tôn",
      "Cù Lao Ông Hổ Long Xuyên",
    ],
    address: {
      "@type": "PostalAddress",
      addressLocality: "Long Xuyên",
      addressRegion: "An Giang",
      postalCode: "880000",
      addressCountry: "VN",
    },
    areaServed: [
      { "@type": "AdministrativeArea", name: "An Giang" },
      { "@type": "City", name: "Châu Đốc" },
      { "@type": "City", name: "Tịnh Biên" },
      { "@type": "AdministrativeArea", name: "Tri Tôn" },
      { "@type": "City", name: "Long Xuyên" },
    ],
    priceRange: "450.000 ₫ - 2.200.000 ₫",
  };
}

export function buildBreadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  };
}

export function buildFaqJsonLd(faqs: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function buildItemListJsonLd(
  name: string,
  items: { name: string; path: string; image?: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: items.length,
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      url: canonicalUrl(item.path),
      ...(item.image ? { image: toAbsoluteUrl(item.image) } : {}),
    })),
  };
}

export function buildHomestayJsonLd(homestay: HomestayDetail, reviews: Review[]) {
  const url = toAbsoluteUrl(`/homestays/${homestay.slug}`);
  const gallery = getHomestayGallery(homestay);
  const images = (gallery.length > 0 ? gallery : [getHomestayImage(homestay)])
    .filter(Boolean)
    .map((img) => toAbsoluteUrl(img));

  const prices = homestay.roomTypes
    .map((rt) => Number(rt.basePrice))
    .filter((p) => Number.isFinite(p) && p > 0);
  const minPrice = prices.length ? Math.min(...prices) : null;
  const maxPrice = prices.length ? Math.max(...prices) : null;
  const priceRange =
    minPrice != null && maxPrice != null
      ? minPrice === maxPrice
        ? formatVnd(minPrice)
        : `${formatVnd(minPrice)} - ${formatVnd(maxPrice)}`
      : undefined;

  const uniqueAmenities = [
    ...new Set(
      homestay.roomTypes
        .flatMap((rt) => (rt.amenities || "").split(","))
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];

  const makesOffer = homestay.roomTypes
    .filter((rt) => Number.isFinite(Number(rt.basePrice)) && Number(rt.basePrice) > 0)
    .map((rt) => ({
      "@type": "Offer",
      name: rt.name,
      price: Number(rt.basePrice),
      priceCurrency: "VND",
      availability: rt.rooms?.some((r) => r.isActive)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      url,
    }));

  const zone = getZoneSeoByCode(homestay.zoneCode);
  const lat = Number(homestay.lat);
  const lng = Number(homestay.lng);
  const avgRating = Number(homestay.avgRating);
  const validReviews = reviews.filter(
    (r) =>
      r.comment?.trim() &&
      Number.isFinite(Number(r.rating)) &&
      Number(r.rating) >= 1 &&
      Number(r.rating) <= 5,
  );

  return {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    name: homestay.name,
    description:
      getHomestayDescription(homestay) ||
      `${homestay.name} tọa lạc tại ${getHomestayAddress(homestay, homestay.zoneName)}, An Giang.`,
    url,
    image: images.length > 1 ? images : images[0],
    priceRange,
    checkinTime: "14:00",
    checkoutTime: "12:00",
    address: {
      "@type": "PostalAddress",
      streetAddress: getHomestayAddress(homestay, homestay.zoneName),
      addressLocality: zone.shortName,
      addressRegion: "An Giang",
      postalCode: ZONE_POSTAL_CODES[homestay.zoneCode] || "880000",
      addressCountry: "VN",
    },
    geo:
      Number.isFinite(lat) && Number.isFinite(lng)
        ? {
            "@type": "GeoCoordinates",
            latitude: lat,
            longitude: lng,
          }
        : undefined,
    containedInPlace: {
      "@type": "TouristDestination",
      name: zone.name,
      url: toAbsoluteUrl(zonePath(homestay.zoneCode)),
    },
    amenityFeature:
      uniqueAmenities.length > 0
        ? uniqueAmenities.map((am) => ({
            "@type": "LocationFeatureSpecification",
            name: am,
            value: true,
          }))
        : undefined,
    makesOffer: makesOffer.length > 0 ? makesOffer : undefined,
    aggregateRating:
      homestay.reviewCount > 0 && Number.isFinite(avgRating) && avgRating >= 1 && avgRating <= 5
        ? {
            "@type": "AggregateRating",
            ratingValue: Number(avgRating.toFixed(2)),
            reviewCount: homestay.reviewCount,
            bestRating: 5,
            worstRating: 1,
          }
        : undefined,
    review:
      validReviews.length > 0
        ? validReviews.map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.reviewerName || "Khách lưu trú" },
            datePublished: toVnIsoDateTime(r.createdAt),
            reviewBody: r.comment,
            reviewRating: {
              "@type": "Rating",
              ratingValue: Number(r.rating),
              bestRating: 5,
              worstRating: 1,
            },
          }))
        : undefined,
  };
}

export function buildBlogArticleJsonLd(post: BlogPost) {
  const url = toAbsoluteUrl(`/blog/${post.slug}`);
  const imageUrl = toAbsoluteUrl(getBlogImage(post.slug, post.title, post.coverImageUrl));
  const published = toVnIsoDateTime(post.createdAt, "2026-01-01T00:00:00+07:00")!;
  const wordCount = post.content.trim().split(/\s+/).filter(Boolean).length;
  const matchedZone = matchZoneForBlog(post);

  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.metaDesc,
    image: [imageUrl],
    inLanguage: "vi-VN",
    articleSection: matchedZone ? `Du lịch ${matchedZone.shortName}` : "Cẩm nang du lịch An Giang",
    keywords: [
      ...(matchedZone ? [matchedZone.shortName, `homestay ${matchedZone.shortName}`] : []),
      "du lịch An Giang",
      "homestay An Giang",
      BRAND_NAME,
    ].join(", "),
    wordCount,
    isPartOf: { "@id": websiteId() },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    datePublished: published,
    dateModified: published,
    author: {
      "@type": "Person",
      name: post.authorName || BRAND_NAME,
      url: toAbsoluteUrl("/gioi-thieu"),
    },
    publisher: {
      "@type": "Organization",
      "@id": organizationId(),
      name: BRAND_NAME,
      url: canonicalUrl("/"),
      logo: {
        "@type": "ImageObject",
        url: toAbsoluteUrl(DEFAULT_LOGO_PATH),
        width: DEFAULT_LOGO_SIZE.width,
        height: DEFAULT_LOGO_SIZE.height,
      },
    },
    about: matchedZone
      ? {
          "@type": "TouristDestination",
          name: matchedZone.name,
          url: toAbsoluteUrl(`/khu-vuc/${matchedZone.slug}`),
        }
      : { "@type": "Place", name: "An Giang, Việt Nam" },
  };
}

export function buildDestinationJsonLd(profile: ZoneSeoProfile, attractions: Attraction[]) {
  const validAttractions = attractions.filter(
    (a) => Number.isFinite(Number(a.lat)) && Number.isFinite(Number(a.lng)),
  );
  return {
    "@context": "https://schema.org",
    "@type": "TouristDestination",
    name: profile.name,
    description: profile.description,
    url: toAbsoluteUrl(`/khu-vuc/${profile.slug}`),
    image: toAbsoluteUrl(profile.heroImage),
    geo: {
      "@type": "GeoCoordinates",
      latitude: profile.center[0],
      longitude: profile.center[1],
    },
    containedInPlace: {
      "@type": "AdministrativeArea",
      name: "Tỉnh An Giang, Việt Nam",
    },
    touristType: ["Du lịch sinh thái", "Du lịch văn hóa", "Du lịch tâm linh", "Nghỉ dưỡng homestay"],
    includesAttraction:
      validAttractions.length > 0
        ? validAttractions.map((a) => ({
            "@type": "TouristAttraction",
            name: a.name,
            geo: {
              "@type": "GeoCoordinates",
              latitude: Number(a.lat),
              longitude: Number(a.lng),
            },
          }))
        : undefined,
  };
}

export function buildExperiencesJsonLd(experiences: Experience[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Trải nghiệm du lịch bản địa An Giang — ThatSon Trails",
    numberOfItems: experiences.length,
    itemListElement: experiences.map((exp, idx) => {
      const price = Number(exp.price);
      const zoneHref = ZONE_CODE_TO_SLUG[exp.zoneCode]
        ? `/khu-vuc/${ZONE_CODE_TO_SLUG[exp.zoneCode]}`
        : "/experiences";
      return {
        "@type": "ListItem",
        position: idx + 1,
        item: {
          "@type": "TouristTrip",
          name: exp.name,
          description: `Trải nghiệm bản địa tại ${exp.zoneName}, tổ chức cùng ${exp.partnerName}.`,
          image: toAbsoluteUrl(getExperienceImage(exp.id, exp.name)),
          touristType: "Du lịch bản địa An Giang",
          provider: { "@type": "Organization", name: exp.partnerName || BRAND_NAME },
          offers: {
            "@type": "Offer",
            ...(Number.isFinite(price) && price >= 0 ? { price } : {}),
            priceCurrency: "VND",
            availability: exp.isActive
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
            url: toAbsoluteUrl(zoneHref),
          },
        },
      };
    }),
  };
}

export function buildMapAttractionsJsonLd(attractions: Attraction[]) {
  const valid = attractions.filter(
    (a) => Number.isFinite(Number(a.lat)) && Number.isFinite(Number(a.lng)),
  );
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "12 Điểm Tham Quan Nổi Tiếng Tại An Giang",
    numberOfItems: valid.length,
    itemListElement: valid.map((a, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "TouristAttraction",
        name: a.name,
        description: `${a.name} (${a.category}) thuộc phân khu ${a.zoneName}, tỉnh An Giang.`,
        geo: {
          "@type": "GeoCoordinates",
          latitude: Number(a.lat),
          longitude: Number(a.lng),
        },
        address: {
          "@type": "PostalAddress",
          addressLocality: ZONE_META[a.zoneCode]?.shortName || a.zoneName,
          addressRegion: "An Giang",
          addressCountry: "VN",
        },
      },
    })),
  };
}
