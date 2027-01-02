import type { Metadata } from "next";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { jsonLd, toAbsoluteUrl } from "@/lib/format";
import { getBlogImage } from "@/lib/media";
import { buildBreadcrumbJsonLd, buildItemListJsonLd } from "@/lib/seo";
import type { BlogPost, PageResponse } from "@/types/api";
import { BlogListClient } from "./BlogListClient";

const PAGE_URL = toAbsoluteUrl("/blog");
const OG_IMG = toAbsoluteUrl("/images/an-giang/att-04-rung-tram-tra-su.jpg");

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cẩm Nang Du Lịch An Giang — Lịch Trình & Homestay",
  description:
    "Kinh nghiệm du lịch tự túc An Giang: lễ Vía Bà Núi Sam, mùa nước nổi Rừng Tràm Trà Sư, check-in Hồ Tà Pạ Tri Tôn và gợi ý homestay bản địa.",
  keywords: [
    "cẩm nang du lịch An Giang",
    "kinh nghiệm du lịch An Giang tự túc",
    "lịch trình An Giang 3 ngày 2 đêm",
    "kinh nghiệm đi Rừng Tràm Trà Sư",
    "lễ hội vía Bà Chúa Xứ Núi Sam",
    "check-in Hồ Tà Pạ Tri Tôn",
    "ThatSon Trails blog",
  ],
  alternates: { canonical: PAGE_URL },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    title: "Cẩm Nang Du Lịch An Giang | ThatSon Trails",
    description:
      "Tổng hợp bài viết kinh nghiệm du lịch Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.",
    url: PAGE_URL,
    images: [{ url: OG_IMG, width: 960, height: 600, alt: "Cẩm nang du lịch An Giang" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Cẩm Nang Du Lịch An Giang | ThatSon Trails",
    description:
      "Tổng hợp bài viết kinh nghiệm du lịch Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.",
    images: [OG_IMG],
  },
};

async function fetchInitialBlogs(): Promise<BlogPost[]> {
  try {
    const res = await fetch(`${SERVER_API_BASE_URL}/api/v1/public/blogs?page=0&size=12`, {
      next: { revalidate: 120 },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return [];
    const data = (await res.json())?.data as PageResponse<BlogPost> | undefined;
    return data?.content ?? [];
  } catch {
    return [];
  }
}

export default async function BlogListPage() {
  const blogs = await fetchInitialBlogs();
  const schemas = [
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Cẩm nang du lịch An Giang", path: "/blog" },
    ]),
    ...(blogs.length > 0
      ? [
          buildItemListJsonLd(
            "Cẩm nang du lịch An Giang — ThatSon Trails",
            blogs.map((b) => ({
              name: b.title,
              path: `/blog/${b.slug}`,
              image: getBlogImage(b.slug, b.title),
            })),
          ),
        ]
      : []),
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
      <BlogListClient initialBlogs={blogs} />
    </>
  );
}
