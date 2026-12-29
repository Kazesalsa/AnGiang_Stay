import type { Metadata } from "next";
import { SERVER_API_BASE_URL } from "@/lib/api";
import { toAbsoluteUrl } from "@/lib/format";
import type { BlogPost, PageResponse } from "@/types/api";
import { BlogListClient } from "./BlogListClient";

const PAGE_URL = toAbsoluteUrl("/blog");
const OG_IMG = toAbsoluteUrl("/images/an-giang/att-04-rung-tram-tra-su.jpg");

export const metadata: Metadata = {
  title: "Cẩm Nang Du Lịch An Giang — Lịch Trình, Ẩm Thực & Homestay Bảy Núi",
  description:
    "Kinh nghiệm du lịch tự túc An Giang: lễ vía Bà Chúa Xứ Núi Sam, mùa nước nổi Rừng Tràm Trà Sư, check-in Hồ Tà Pạ Tri Tôn và gợi ý homestay chuẩn bản địa.",
  alternates: { canonical: PAGE_URL },
  openGraph: {
    type: "website",
    title: "Cẩm Nang Du Lịch An Giang | ThatSon Trails",
    description:
      "Tổng hợp bài viết kinh nghiệm du lịch Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.",
    url: PAGE_URL,
    images: [{ url: OG_IMG, alt: "Cẩm nang du lịch An Giang" }],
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
  return <BlogListClient initialBlogs={blogs} />;
}
