/**
 * Kiểm toán toàn diện Technical SEO & On-Page SSR cho ThatSon Trails.
 *
 * Cách chạy:
 *   npm run seo:audit
 *   AUDIT_BASE_URL=https://thatsontrails.duckdns.org npm run seo:audit
 */

const INDEXNOW_KEY = "7a9f4c2e8b1d4a6f9e3c5b7d2a8f1e4c";
const base = (
  process.argv.find((a) => /^https?:\/\//i.test(a)) ||
  process.env.AUDIT_BASE_URL ||
  "http://127.0.0.1:3000"
).replace(/\/+$/, "");

let passed = 0;
let failed = 0;

function log(ok, label, detail) {
  if (ok) passed++;
  else failed++;
  console.log(`[${ok ? "PASS" : "FAIL"}] ${label} — ${detail}`);
}

async function fetchText(path) {
  const res = await fetch(`${base}${path}`, {
    redirect: "follow",
    signal: AbortSignal.timeout(12000),
  });
  return { status: res.status, headers: res.headers, text: await res.text() };
}

function getMetaContent(html, attrName, attrVal) {
  const re1 = new RegExp(
    `<meta[^>]*${attrName}="${attrVal}"[^>]*content="([^"]*)"`,
    "i",
  );
  const re2 = new RegExp(
    `<meta[^>]*content="([^"]*)"[^>]*${attrName}="${attrVal}"`,
    "i",
  );
  return (html.match(re1)?.[1] || html.match(re2)?.[1] || "").trim();
}

function parseJsonLdObjects(html) {
  const blocks = [
    ...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
  ];
  return blocks.map((m) => {
    try {
      return JSON.parse(m[1]);
    } catch {
      return { "@type": "INVALID_JSON" };
    }
  });
}

function inspectPublicHtml(path, html, expectedSchemas) {
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").trim();
  const desc = getMetaContent(html, "name", "description");
  const canonical = (
    html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]*)"/i)?.[1] ||
    html.match(/<link[^>]*href="([^"]*)"[^>]*rel="canonical"/i)?.[1] ||
    ""
  ).trim();
  const h1Matches = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)];
  const h1 = (h1Matches[0]?.[1] || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const ogTitle = Boolean(getMetaContent(html, "property", "og:title"));
  const ogImg = Boolean(getMetaContent(html, "property", "og:image"));
  const twCard = Boolean(getMetaContent(html, "name", "twitter:card"));
  const schemaObjs = parseJsonLdObjects(html);
  const schemas = schemaObjs.map((o) => o["@type"] || "NO_TYPE");
  const validSchemas =
    !schemas.includes("INVALID_JSON") && expectedSchemas.every((t) => schemas.includes(t));
  // Trang dùng LeafletMap (next/dynamic ssr:false) chỉ bailout trong khung bản đồ; phát hiện bailout toàn trang qua H1 + độ dài nội dung
  const hasRichSsr = h1Matches.length === 1 && Boolean(h1) && html.length > 15000;

  const ok =
    Boolean(title) &&
    desc.length >= 50 &&
    desc.length <= 165 &&
    Boolean(canonical) &&
    hasRichSsr &&
    ogTitle &&
    ogImg &&
    twCard &&
    validSchemas;

  log(
    ok,
    `SSR SEO ${path}`,
    `H1(${h1Matches.length})="${h1.slice(0, 44)}", titleLen=${title.length}, descLen=${desc.length}, canonical=${Boolean(canonical)}, OG=${ogTitle && ogImg}, JSON-LD=[${schemas.join(",")}]`,
  );
  return { schemaObjs, html };
}

async function main() {
  console.log(`ThatSon Trails SEO Audit — Target: ${base}\n`);

  // 1. Endpoint kỹ thuật SEO
  const robots = await fetchText("/robots.txt");
  log(
    robots.status === 200 &&
      robots.text.includes("Disallow: /admin") &&
      robots.text.includes("Disallow: /contracts") &&
      robots.text.includes("Allow: /khu-vuc") &&
      robots.text.includes("Allow: /api/v1/public/"),
    "robots.txt",
    `HTTP ${robots.status}`,
  );

  const sitemap = await fetchText("/sitemap.xml");
  const locs = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/gi)].map((m) => m[1].trim());
  const imgLocs = [...sitemap.text.matchAll(/<image:loc>([^<]+)<\/image:loc>/gi)].map((m) =>
    m[1].trim(),
  );
  const hasHsUrls = locs.some((u) => /\/homestays\/[^/?#]+$/.test(u));
  const hasBlogUrls = locs.some((u) => /\/blog\/[^/?#]+$/.test(u));
  const badAmp = /&(?!amp;|lt;|gt;|quot;|apos;)/.test(sitemap.text);
  log(
    sitemap.status === 200 &&
      sitemap.text.includes("<urlset") &&
      sitemap.text.includes("/khu-vuc/chau-doc") &&
      sitemap.text.includes("/gioi-thieu") &&
      hasHsUrls &&
      hasBlogUrls &&
      imgLocs.length > 0 &&
      !badAmp,
    "sitemap.xml (+dynamic URLs & image sitemap)",
    `HTTP ${sitemap.status}, urls=${locs.length}, images=${imgLocs.length}, hasHomestays=${hasHsUrls}, hasBlogs=${hasBlogUrls}`,
  );

  const feed = await fetchText("/feed.xml");
  const feedItems = [...feed.text.matchAll(/<item>/gi)].length;
  log(
    feed.status === 200 &&
      feed.text.includes("<rss") &&
      feed.text.includes("<channel>") &&
      feed.text.includes("/blog/") &&
      feed.text.includes("/homestays/"),
    "feed.xml (RSS 2.0 + dynamic items)",
    `HTTP ${feed.status}, items=${feedItems}`,
  );

  const manifest = await fetchText("/manifest.webmanifest");
  log(
    manifest.status === 200 &&
      manifest.text.includes("ThatSon Trails") &&
      manifest.text.includes("192x192") &&
      manifest.text.includes("512x512"),
    "manifest.webmanifest (square icons)",
    `HTTP ${manifest.status}`,
  );

  const indexnow = await fetchText(`/${INDEXNOW_KEY}.txt`);
  log(
    indexnow.status === 200 && indexnow.text.trim() === INDEXNOW_KEY,
    `IndexNow key (/${INDEXNOW_KEY}.txt)`,
    `HTTP ${indexnow.status}`,
  );

  // 1b. Tài nguyên thương hiệu / Favicon / OG Image phải trả 200 OK
  for (const asset of [
    "/icon.svg",
    "/icon-192.png",
    "/icon-512.png",
    "/apple-touch-icon.png",
    "/logo-dark.png",
    "/images/an-giang/banner-all-an-giang.jpg",
  ]) {
    const r = await fetch(`${base}${asset}`, { method: "HEAD", signal: AbortSignal.timeout(8000) });
    log(r.status === 200, `Asset ${asset}`, `HTTP ${r.status}`);
  }

  // 2. Trang công khai chính (kiểm tra đúng 1 H1 SSR thật, không CSR bailout, đủ JSON-LD)
  const publicPages = [
    ["/", ["WebSite", "TravelAgency", "ItemList", "FAQPage"]],
    ["/homestays", ["BreadcrumbList", "ItemList"]],
    ["/khu-vuc/chau-doc", ["TouristDestination", "BreadcrumbList", "ItemList", "FAQPage"]],
    ["/khu-vuc/tinh-bien", ["TouristDestination", "BreadcrumbList", "ItemList", "FAQPage"]],
    ["/khu-vuc/tri-ton", ["TouristDestination", "BreadcrumbList", "ItemList", "FAQPage"]],
    ["/khu-vuc/long-xuyen", ["TouristDestination", "BreadcrumbList", "ItemList", "FAQPage"]],
    ["/experiences", ["BreadcrumbList", "ItemList"]],
    ["/map", ["BreadcrumbList", "ItemList"]],
    ["/blog", ["BreadcrumbList", "ItemList"]],
    ["/gioi-thieu", ["AboutPage", "TravelAgency", "FAQPage", "BreadcrumbList"]],
  ];

  for (const [path, expectedSchemas] of publicPages) {
    const res = await fetchText(path);
    if (res.status !== 200) {
      log(false, `SSR SEO ${path}`, `HTTP ${res.status}`);
      continue;
    }
    inspectPublicHtml(path, res.text, expectedSchemas);
  }

  // 3. Faceted filter & query không hợp lệ trên /homestays và /experiences phải noindex,follow
  for (const [label, qPath] of [
    ["Faceted /homestays?keyword=...&sort=...", "/homestays?keyword=tra+su&sort=price_asc"],
    ["Invalid /homestays?zoneCode=INVALID", "/homestays?zoneCode=INVALID"],
    ["Filtered /experiences?zoneCode=TINH_BIEN", "/experiences?zoneCode=TINH_BIEN"],
  ]) {
    const res = await fetchText(qPath);
    const robotsMeta = getMetaContent(res.text, "name", "robots");
    log(
      res.status === 200 && /noindex,\s*follow/i.test(robotsMeta) && /<h1[^>]*>/.test(res.text),
      label,
      `HTTP ${res.status}, robots="${robotsMeta}"`,
    );
  }

  // 4. ?zoneCode=CHAU_DOC canonicalize về /khu-vuc/chau-doc
  const zoneParam = await fetchText("/homestays?zoneCode=CHAU_DOC");
  log(
    zoneParam.status === 200 &&
      /rel="canonical"[^>]*href="[^"]*\/khu-vuc\/chau-doc"/i.test(zoneParam.text) &&
      /<h1[^>]*>[\s\S]*Châu Đốc/i.test(zoneParam.text),
    "Canonical /homestays?zoneCode=CHAU_DOC -> /khu-vuc/chau-doc",
    `HTTP ${zoneParam.status}`,
  );

  // 5. Trang động (kiểm tra đồng bộ Review SSR <-> LodgingBusiness JSON-LD & Article JSON-LD)
  const hsUrl = locs.find((u) => /\/homestays\/[^/?#]+$/.test(u));
  if (hsUrl) {
    const hsPath = new URL(hsUrl).pathname;
    const res = await fetchText(hsPath);
    const { schemaObjs } = inspectPublicHtml(hsPath, res.text, ["LodgingBusiness", "BreadcrumbList"]);
    const lodging = schemaObjs.find((o) => o["@type"] === "LodgingBusiness");
    if (lodging?.review?.length > 0) {
      const firstReviewer = lodging.review[0]?.author?.name || "";
      const visibleInSsr =
        Boolean(firstReviewer) &&
        res.text.includes(firstReviewer) &&
        !res.text.includes("Chưa có đánh giá nào.");
      log(
        visibleInSsr,
        `SSR Reviews sync ${hsPath}`,
        `jsonLdReviews=${lodging.review.length}, visibleInSsr=${visibleInSsr}`,
      );
    }
  }
  const blogUrl = locs.find((u) => /\/blog\/[^/?#]+$/.test(u));
  if (blogUrl) {
    const blogPath = new URL(blogUrl).pathname;
    const res = await fetchText(blogPath);
    inspectPublicHtml(blogPath, res.text, ["Article", "BreadcrumbList"]);
  }

  // 6. Các route riêng tư phải có noindex
  for (const p of ["/admin", "/host", "/account", "/login", "/register", "/contracts/verify/demo"]) {
    const res = await fetchText(p);
    const robotsMeta = getMetaContent(res.text, "name", "robots");
    const hasNoindex = /noindex/i.test(robotsMeta);
    log(
      res.status === 200 && hasNoindex,
      `Private noindex ${p}`,
      `HTTP ${res.status}, robots="${robotsMeta}"`,
    );
  }

  console.log(`\nKết quả SEO Audit — PASS: ${passed} | FAIL: ${failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
});
