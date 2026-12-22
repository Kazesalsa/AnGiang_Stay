import { HomeClient } from "@/components/home/HomeClient";
import { jsonLd, SITE_URL } from "@/lib/format";

const WEBSITE_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "ThatSon Trails — Đặt phòng Homestay & Trải nghiệm Du lịch An Giang",
  url: SITE_URL || "/",
  potentialAction: {
    "@type": "SearchAction",
    target: `${SITE_URL}/homestays?keyword={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(WEBSITE_SCHEMA) }}
      />
      <HomeClient />
    </>
  );
}
