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

const AUDIT_USER_AGENTS = {
  Googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  Chrome:
    "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Mobile Safari/537.36",
  Zalo: "Mozilla/5.0 (compatible; ZaloPC-win32; ZaloBot)",
};

let passed = 0;
let failed = 0;

function log(ok, label, detail) {
  if (ok) passed++;
  else failed++;
  console.log(`[${ok ? "PASS" : "FAIL"}] ${label} — ${detail}`);
}

async function fetchText(path, userAgent = AUDIT_USER_AGENTS.Googlebot) {
  const res = await fetch(`${base}${path}`, {
    redirect: "follow",
    headers: { "User-Agent": userAgent },
    signal: AbortSignal.timeout(12000),
  });
  return { status: res.status, headers: res.headers, text: await res.text() };
}

function extractHead(html) {
  return html.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1] || "";
}

function getMetaContent(scopeHtml, attrName, attrVal) {
  const re1 = new RegExp(`<meta[^>]*${attrName}="${attrVal}"[^>]*content="([^"]*)"`, "i");
  const re2 = new RegExp(`<meta[^>]*content="([^"]*)"[^>]*${attrName}="${attrVal}"`, "i");
  return (scopeHtml.match(re1)?.[1] || scopeHtml.match(re2)?.[1] || "").trim();
}

function getLinkHref(scopeHtml, relVal, extraAttrRe = null) {
  const links = [...scopeHtml.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
  for (const tag of links) {
    if (!new RegExp(`\\brel="${relVal}"`, "i").test(tag)) continue;
    if (extraAttrRe && !extraAttrRe.test(tag)) continue;
    const href = tag.match(/\bhref="([^"]*)"/i)?.[1]?.trim();
    if (href) return href;
  }
  return "";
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

function hasValidIsoDate(val) {
  if (typeof val !== "string" || !val.trim()) return false;
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(val) ||
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/i.test(val)
  );
}

function inspectHeadOnly(html) {
  const head = extractHead(html);
  const title = (head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").trim();
  const desc = getMetaContent(head, "name", "description");
  const canonical = getLinkHref(head, "canonical");
  const rssHref = getLinkHref(head, "alternate", /type="application\/rss\+xml"/i);
  const ogTitle = getMetaContent(head, "property", "og:title");
  const ogImg = getMetaContent(head, "property", "og:image");
  const ogSiteName = getMetaContent(head, "property", "og:site_name");
  const twCard = getMetaContent(head, "name", "twitter:card");
  const robots = getMetaContent(head, "name", "robots");
  const googlebot = getMetaContent(head, "name", "googlebot");
  return {
    head,
    title,
    desc,
    canonical,
    rssHref,
    ogTitle,
    ogImg,
    ogSiteName,
    twCard,
    robots,
    googlebot,
  };
}

function inspectPublicHtml(path, html, expectedSchemas) {
  const m = inspectHeadOnly(html);
  const h1Matches = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)];
  const h1 = (h1Matches[0]?.[1] || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const schemaObjs = parseJsonLdObjects(html);
  const schemas = schemaObjs.map((o) => o["@type"] || "NO_TYPE");
  const validSchemas =
    !schemas.includes("INVALID_JSON") && expectedSchemas.every((t) => schemas.includes(t));
  // Trang dùng LeafletMap (next/dynamic ssr:false) chỉ bailout trong khung bản đồ; phát hiện bailout toàn trang qua H1 + độ dài nội dung
  const hasRichSsr = h1Matches.length === 1 && Boolean(h1) && html.length > 15000;
  const hasRobotsInHead = Boolean(m.robots) && /max-image-preview:large/i.test(m.googlebot);

  const ok =
    Boolean(m.title) &&
    m.desc.length >= 50 &&
    m.desc.length <= 165 &&
    Boolean(m.canonical) &&
    Boolean(m.rssHref) &&
    hasRichSsr &&
    Boolean(m.ogTitle) &&
    Boolean(m.ogImg) &&
    Boolean(m.ogSiteName) &&
    Boolean(m.twCard) &&
    hasRobotsInHead &&
    validSchemas;

  log(
    ok,
    `SSR SEO ${path}`,
    `H1(${h1Matches.length})="${h1.slice(0, 40)}", headTitle=${m.title.length}, headDesc=${m.desc.length}, canonical=${Boolean(m.canonical)}, rss=${Boolean(m.rssHref)}, ogSite=${Boolean(m.ogSiteName)}, maxImgPrev=${hasRobotsInHead}, JSON-LD=[${schemas.join(",")}]`,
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

  // 1b. Tài nguyên thương hiệu / Favicon (.ico & .svg & PNG) / OG Image phải trả 200 OK
  for (const asset of [
    "/favicon.ico",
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

  // 2. Trang công khai chính (kiểm tra metadata nằm gọn trong <head>, đúng 1 H1 SSR thật, đủ JSON-LD)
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

  // 3. Faceted filter & query không hợp lệ trên /homestays và /experiences phải noindex,follow trong <head>
  for (const [label, qPath] of [
    ["Faceted /homestays?keyword=...&sort=...", "/homestays?keyword=tra+su&sort=price_asc"],
    ["Invalid /homestays?zoneCode=INVALID", "/homestays?zoneCode=INVALID"],
    ["Filtered /experiences?zoneCode=TINH_BIEN", "/experiences?zoneCode=TINH_BIEN"],
  ]) {
    const res = await fetchText(qPath);
    const m = inspectHeadOnly(res.text);
    log(
      res.status === 200 &&
        /noindex,\s*follow/i.test(m.robots) &&
        Boolean(m.rssHref) &&
        /<h1[^>]*>/.test(res.text),
      label,
      `HTTP ${res.status}, headRobots="${m.robots}", headRss=${Boolean(m.rssHref)}`,
    );
  }

  // 4. ?zoneCode=CHAU_DOC canonicalize về /khu-vuc/chau-doc trong <head>, có twitter card & max-image-preview
  const zoneParam = await fetchText("/homestays?zoneCode=CHAU_DOC");
  const zm = inspectHeadOnly(zoneParam.text);
  log(
    zoneParam.status === 200 &&
      /\/khu-vuc\/chau-doc$/i.test(zm.canonical) &&
      Boolean(zm.twCard) &&
      Boolean(zm.ogSiteName) &&
      Boolean(zm.rssHref) &&
      /max-image-preview:large/i.test(zm.googlebot) &&
      /<h1[^>]*>[\s\S]*Châu Đốc/i.test(zoneParam.text),
    "Canonical /homestays?zoneCode=CHAU_DOC -> /khu-vuc/chau-doc",
    `HTTP ${zoneParam.status}, canonical=${zm.canonical}, tw=${Boolean(zm.twCard)}, rss=${Boolean(zm.rssHref)}`,
  );

  // 5. Trang động (kiểm tra đồng bộ Review SSR <-> LodgingBusiness JSON-LD, ISO+07:00 datePublished & Article JSON-LD)
  const hsUrl = locs.find((u) => /\/homestays\/[^/?#]+$/.test(u));
  const hsPath = hsUrl ? new URL(hsUrl).pathname : null;
  if (hsPath) {
    const res = await fetchText(hsPath);
    const { schemaObjs } = inspectPublicHtml(hsPath, res.text, [
      "LodgingBusiness",
      "BreadcrumbList",
    ]);
    const lodging = schemaObjs.find((o) => o["@type"] === "LodgingBusiness");
    if (lodging?.review?.length > 0) {
      const firstReviewer = lodging.review[0]?.author?.name || "";
      const visibleInSsr =
        Boolean(firstReviewer) &&
        res.text.includes(firstReviewer) &&
        !res.text.includes("Chưa có đánh giá nào.");
      const allDatesIso = lodging.review.every(
        (rv) => !rv.datePublished || hasValidIsoDate(rv.datePublished),
      );
      log(
        visibleInSsr && allDatesIso,
        `SSR Reviews sync & ISO date ${hsPath}`,
        `jsonLdReviews=${lodging.review.length}, visibleInSsr=${visibleInSsr}, validIsoDates=${allDatesIso}`,
      );
    }
  }
  const blogUrl = locs.find((u) => /\/blog\/[^/?#]+$/.test(u));
  const blogPath = blogUrl ? new URL(blogUrl).pathname : null;
  if (blogPath) {
    const res = await fetchText(blogPath);
    const { schemaObjs } = inspectPublicHtml(blogPath, res.text, ["Article", "BreadcrumbList"]);
    const article = schemaObjs.find((o) => o["@type"] === "Article");
    const validDates = hasValidIsoDate(article?.datePublished) && hasValidIsoDate(article?.dateModified);
    log(
      validDates,
      `Article ISO date ${blogPath}`,
      `datePublished=${article?.datePublished || "MISSING"}`,
    );
  }

  // 6. Ma trận User-Agent (Googlebot / Chrome / Zalo): không streaming metadata xuống <body>
  const uaPaths = ["/", "/homestays", "/khu-vuc/chau-doc", "/experiences"];
  if (hsPath) uaPaths.push(hsPath);
  if (blogPath) uaPaths.push(blogPath);

  for (const [uaName, uaValue] of Object.entries(AUDIT_USER_AGENTS)) {
    for (const p of uaPaths) {
      const res = await fetchText(p, uaValue);
      const m = inspectHeadOnly(res.text);
      const ok =
        res.status === 200 &&
        Boolean(m.title) &&
        Boolean(m.desc) &&
        Boolean(m.canonical) &&
        Boolean(m.ogImg) &&
        Boolean(m.rssHref) &&
        Boolean(m.robots) &&
        /max-image-preview:large/i.test(m.googlebot);
      log(
        ok,
        `<head> metadata [${uaName}] ${p}`,
        `HTTP ${res.status}, title=${Boolean(m.title)}, desc=${Boolean(m.desc)}, canon=${Boolean(m.canonical)}, ogImg=${Boolean(m.ogImg)}, rss=${Boolean(m.rssHref)}, robots=${Boolean(m.robots)}`,
      );
    }
  }

  // 7. Các route riêng tư phải có noindex trong <head>
  for (const p of ["/admin", "/host", "/account", "/login", "/register", "/contracts/verify/demo"]) {
    const res = await fetchText(p);
    const m = inspectHeadOnly(res.text);
    const hasNoindex = /noindex/i.test(m.robots);
    log(
      res.status === 200 && hasNoindex,
      `Private noindex ${p}`,
      `HTTP ${res.status}, headRobots="${m.robots}"`,
    );
  }

  console.log(`\nKết quả SEO Audit — PASS: ${passed} | FAIL: ${failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
});
