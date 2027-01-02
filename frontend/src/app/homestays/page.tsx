import type { Metadata } from "next";
import { buildQuery } from "@/lib/api";
import { addDays, jsonLd, toAbsoluteUrl, toIsoDate, ZONE_META } from "@/lib/format";
import { ALL_AN_GIANG_BANNER, getHomestayImage } from "@/lib/media";
import { fetchPublicApi } from "@/lib/server-fetch";
import {
  BRAND_NAME,
  buildBreadcrumbJsonLd,
  buildItemListJsonLd,
  DEFAULT_OG_IMAGE_SIZE,
  getZoneSeoByCode,
  zonePath,
} from "@/lib/seo";
import type { HomestaySummary, PageResponse, ZoneCode } from "@/types/api";
import {
  HomestaysClient,
  type HomestayFilters,
  type PriceRangeKey,
  type SortKey,
} from "./HomestaysClient";

const PAGE_URL = toAbsoluteUrl("/homestays");
const OG_IMG = toAbsoluteUrl(ALL_AN_GIANG_BANNER);
const VALID_ZONES = new Set<string>(Object.keys(ZONE_META));
const VALID_PRICES = new Set<PriceRangeKey>([
  "",
  "UNDER_500K",
  "500K_TO_750K",
  "750K_TO_1M",
  "FROM_1M",
]);
const VALID_SORTS = new Set<SortKey>(["", "rating_desc", "price_asc", "price_desc", "reviews_desc"]);

const PRICE_BOUNDS: Record<PriceRangeKey, { minPrice?: number; maxPrice?: number }> = {
  "": {},
  UNDER_500K: { maxPrice: 499999 },
  "500K_TO_750K": { minPrice: 500000, maxPrice: 749999 },
  "750K_TO_1M": { minPrice: 750000, maxPrice: 999999 },
  FROM_1M: { minPrice: 1000000 },
};

const TRACKING_PARAM_RE = /^(?:utm_[a-z0-9_]+|ref|aff|fbclid|gclid|msclkid)$/i;

type RawSearchParams = Record<string, string | string[] | undefined>;

const firstStr = (v: string | string[] | undefined): string =>
  (Array.isArray(v) ? v[0] : v)?.trim() || "";

function getNonTrackingKeys(sp: RawSearchParams): string[] {
  return Object.entries(sp)
    .filter(([k, v]) => !TRACKING_PARAM_RE.test(k) && firstStr(v).length > 0)
    .map(([k]) => k);
}

function parseFilters(sp: RawSearchParams, todayIso: string): HomestayFilters {
  const rawZone = firstStr(sp.zoneCode).toUpperCase();
  const zoneCode: ZoneCode | "" = VALID_ZONES.has(rawZone) ? (rawZone as ZoneCode) : "";
  const keyword = firstStr(sp.keyword).slice(0, 120);
  const qIn = firstStr(sp.checkIn);
  const qOut = firstStr(sp.checkOut);
  const checkIn = /^\d{4}-\d{2}-\d{2}$/.test(qIn) && qIn >= todayIso ? qIn : "";
  const checkOut = checkIn
    ? /^\d{4}-\d{2}-\d{2}$/.test(qOut) && qOut > checkIn
      ? qOut
      : addDays(checkIn, 1)
    : "";
  const rawGuests = firstStr(sp.guests);
  const guests = /^[1-9]\d?$/.test(rawGuests) ? rawGuests : "";
  const rawPrice = firstStr(sp.priceRange) as PriceRangeKey;
  const priceRange: PriceRangeKey = VALID_PRICES.has(rawPrice) ? rawPrice : "";
  const rawSort = firstStr(sp.sort) as SortKey;
  const sort: SortKey = VALID_SORTS.has(rawSort) ? rawSort : "";
  return { zoneCode, keyword, checkIn, checkOut, guests, priceRange, sort };
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const filters = parseFilters(sp, toIsoDate(new Date()));
  const nonTrackingKeys = getNonTrackingKeys(sp);
  const isPureValidZone =
    Boolean(filters.zoneCode) &&
    nonTrackingKeys.length === 1 &&
    nonTrackingKeys[0] === "zoneCode";
  const hasFacetOrExtraParam = !isPureValidZone && nonTrackingKeys.length > 0;

  if (isPureValidZone && filters.zoneCode) {
    const zoneSeo = getZoneSeoByCode(filters.zoneCode);
    const zoneImg = toAbsoluteUrl(zoneSeo.heroImage);
    return {
      title: `Danh Sách Homestay ${zoneSeo.name}`,
      description: zoneSeo.description,
      alternates: { canonical: toAbsoluteUrl(zonePath(filters.zoneCode)) },
      openGraph: {
        type: "website",
        locale: "vi_VN",
        siteName: BRAND_NAME,
        title: `${zoneSeo.title} | ThatSon Trails`,
        description: zoneSeo.description,
        url: toAbsoluteUrl(zonePath(filters.zoneCode)),
        images: [
          {
            url: zoneImg,
            width: zoneSeo.heroImageSize.width,
            height: zoneSeo.heroImageSize.height,
            alt: zoneSeo.h1,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: `${zoneSeo.title} | ThatSon Trails`,
        description: zoneSeo.description,
        images: [zoneImg],
      },
    };
  }

  return {
    title: "Homestay An Giang — Châu Đốc, Tịnh Biên, Tri Tôn",
    description:
      "Tìm và đặt 15+ homestay chọn lọc tại Châu Đốc, Tịnh Biên (Trà Sư), Tri Tôn (Hồ Tà Pạ) và Long Xuyên. Lọc theo ngày trống, số khách và giá minh bạch.",
    keywords: [
      "homestay An Giang",
      "đặt phòng homestay An Giang",
      "homestay Châu Đốc",
      "homestay Tịnh Biên Trà Sư",
      "homestay Tri Tôn Hồ Tà Pạ",
      "homestay Long Xuyên Cù Lao Ông Hổ",
      "ThatSon Trails",
    ],
    alternates: { canonical: PAGE_URL },
    ...(hasFacetOrExtraParam ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: "website",
      locale: "vi_VN",
      siteName: BRAND_NAME,
      title: "Homestay Tại An Giang | ThatSon Trails",
      description:
        "Lọc nhanh homestay trống phòng theo ngày tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.",
      url: PAGE_URL,
      images: [
        {
          url: OG_IMG,
          width: DEFAULT_OG_IMAGE_SIZE.width,
          height: DEFAULT_OG_IMAGE_SIZE.height,
          alt: "Homestay An Giang — ThatSon Trails",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "Homestay Tại An Giang | ThatSon Trails",
      description:
        "Lọc nhanh homestay trống phòng theo ngày tại Châu Đốc, Tịnh Biên, Tri Tôn và Long Xuyên.",
      images: [OG_IMG],
    },
  };
}

async function fetchInitialHomestays(
  filters: HomestayFilters,
): Promise<{ items: HomestaySummary[]; total: number; ok: boolean }> {
  const isDefault = !Object.values(filters).some(Boolean);
  const price = PRICE_BOUNDS[filters.priceRange];
  const validDates = Boolean(filters.checkIn && filters.checkOut && filters.checkOut > filters.checkIn);
  const qs = buildQuery({
    zoneCode: filters.zoneCode || undefined,
    keyword: filters.keyword || undefined,
    checkIn: validDates ? filters.checkIn : undefined,
    checkOut: validDates ? filters.checkOut : undefined,
    guests: filters.guests ? Number(filters.guests) : undefined,
    minPrice: price.minPrice,
    maxPrice: price.maxPrice,
    sort: filters.sort || undefined,
    page: 0,
    size: 9,
  });

  const res = await fetchPublicApi<PageResponse<HomestaySummary>>(`/api/v1/public/homestays${qs}`, {
    revalidateSec: isDefault ? 120 : 0,
    timeoutMs: 8000,
    allowStale: isDefault,
  });
  if (!res.ok) return { items: [], total: 0, ok: false };
  return { items: res.data?.content ?? [], total: res.data?.totalElements ?? 0, ok: true };
}

export default async function HomestaysPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const todayIso = toIsoDate(new Date());
  const initialFilters = parseFilters(await searchParams, todayIso);
  const { items, total, ok } = await fetchInitialHomestays(initialFilters);

  const schemas = [
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Homestay An Giang", path: "/homestays" },
    ]),
    ...(items.length > 0
      ? [
          buildItemListJsonLd(
            "Danh sách Homestay Tại An Giang — ThatSon Trails",
            items.map((h) => ({
              name: h.name,
              path: `/homestays/${h.slug}`,
              image: getHomestayImage(h) || undefined,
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
      <HomestaysClient
        initialItems={items}
        initialTotal={total}
        initialLoaded={ok}
        initialFilters={initialFilters}
        initialTodayIso={todayIso}
      />
    </>
  );
}
