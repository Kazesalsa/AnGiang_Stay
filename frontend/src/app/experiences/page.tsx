import type { Metadata } from "next";
import { buildQuery, SERVER_API_BASE_URL } from "@/lib/api";
import { jsonLd, toAbsoluteUrl, ZONE_META } from "@/lib/format";
import { buildBreadcrumbJsonLd, buildExperiencesJsonLd } from "@/lib/seo";
import type { Experience, Voucher, ZoneCode } from "@/types/api";
import { ExperiencesClient } from "./ExperiencesClient";

const PAGE_URL = toAbsoluteUrl("/experiences");
const OG_IMG = toAbsoluteUrl("/images/an-giang/exp-05-xuong-tra-su.jpg");
const VALID_ZONES = new Set<string>(Object.keys(ZONE_META));
const TRACKING_PARAM_RE = /^(?:utm_[a-z0-9_]+|ref|aff|fbclid|gclid|msclkid)$/i;

type RawSearchParams = Record<string, string | string[] | undefined>;
const firstStr = (v: string | string[] | undefined): string =>
  (Array.isArray(v) ? v[0] : v)?.trim() || "";

function hasNonTrackingParam(sp: RawSearchParams): boolean {
  return Object.entries(sp).some(([k, v]) => !TRACKING_PARAM_RE.test(k) && firstStr(v).length > 0);
}

function parseZone(sp: RawSearchParams): ZoneCode | "" {
  const raw = (firstStr(sp.zoneCode) || firstStr(sp.zone)).toUpperCase();
  return VALID_ZONES.has(raw) ? (raw as ZoneCode) : "";
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const zoneCode = parseZone(sp);
  const zone = zoneCode ? ZONE_META[zoneCode] : null;
  const isFiltered = hasNonTrackingParam(sp);
  return {
    title: zone
      ? `Trải Nghiệm Bản Địa ${zone.shortName} — An Giang`
      : "Trải Nghiệm Bản Địa An Giang — Trà Sư, Núi Cấm",
    description:
      "Đặt 15 trải nghiệm bản địa An Giang: xuồng Rừng Tràm Trà Sư, săn mây Núi Cấm, dệt thổ cẩm Làng Chăm, gà đốt Ô Thum và chợ nổi Long Xuyên.",
    keywords: [
      "trải nghiệm du lịch An Giang",
      "chèo xuồng rừng tràm Trà Sư",
      "gà đốt Ô Thum Tri Tôn",
      "dệt thổ cẩm Làng Chăm Châu Giang",
      "chợ nổi Long Xuyên bình minh",
      "ThatSon Trails trải nghiệm bản địa",
    ],
    alternates: { canonical: PAGE_URL },
    robots: isFiltered ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "website",
      locale: "vi_VN",
      title: "Trải Nghiệm Du Lịch Bản Địa An Giang | ThatSon Trails",
      description:
        "Đặt kèm tour trải nghiệm cùng người bản địa tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.",
      url: PAGE_URL,
      images: [{ url: OG_IMG, width: 960, height: 600, alt: "Trải nghiệm du lịch bản địa An Giang" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Trải Nghiệm Du Lịch Bản Địa An Giang | ThatSon Trails",
      description:
        "Đặt kèm tour trải nghiệm cùng người bản địa tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.",
      images: [OG_IMG],
    },
  };
}

async function fetchJson<T>(path: string, isDefault = true): Promise<T | null> {
  try {
    const res = await fetch(`${SERVER_API_BASE_URL}${path}`, {
      ...(isDefault ? { next: { revalidate: 120 } } : { cache: "no-store" }),
      signal: AbortSignal.timeout(2500),
    });
    return res.ok ? (((await res.json())?.data as T | undefined) ?? null) : null;
  } catch {
    return null;
  }
}

export default async function ExperiencesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const initialZoneCode = parseZone(await searchParams);
  const expQs = initialZoneCode ? buildQuery({ zoneCode: initialZoneCode }) : "";
  const [experiences, vouchers] = await Promise.all([
    fetchJson<Experience[]>(`/api/v1/public/experiences${expQs}`, !initialZoneCode),
    fetchJson<Voucher[]>("/api/v1/public/vouchers", true),
  ]);

  const items = experiences ?? [];
  const schemas = [
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Trải nghiệm bản địa An Giang", path: "/experiences" },
    ]),
    ...(items.length > 0 ? [buildExperiencesJsonLd(items)] : []),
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
      <ExperiencesClient
        initialItems={items}
        initialLoaded={experiences !== null}
        initialVouchers={vouchers ?? []}
        initialZoneCode={initialZoneCode}
      />
    </>
  );
}
