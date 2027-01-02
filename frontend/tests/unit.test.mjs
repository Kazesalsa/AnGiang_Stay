import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (rel) => readFileSync(new URL(`../src/${rel}`, import.meta.url), "utf8");
const hasAll = (src, list, label) => {
  for (const x of list) assert.ok(src.includes(x), `${label} thiếu ${x}`);
};

test("api.ts: token chỉ ở bộ nhớ, lỗi theo trường, 401/403, utm & payout endpoints", () => {
  const src = read("lib/api.ts");
  assert.doesNotMatch(src, /(?:local|session)Storage\.(?:set|get)Item/);
  assert.match(src, /payload\?\.errors/);
  hasAll(
    src,
    [
      "get code()",
      "get errors()",
      "401:",
      "403:",
      "utmSource",
      "affiliateCode",
      "payoutSummary",
      "/payouts/summary",
      "updateRoomType",
      "deleteRoom",
      "updateHomestay",
      "homestayReviews",
    ],
    "api.ts",
  );
});

test("Admin chỉ gọi /api/v1/admin/** (an toàn siết /api/v1/host/** cho HOST)", () => {
  const joined = [
    "app/admin/page.tsx",
    "components/analytics/AnalyticsSlot.tsx",
    "components/analytics/analytics-api.ts",
  ]
    .map(read)
    .join("\n");
  assert.doesNotMatch(joined, /api\.host\.|\/api\/v1\/host/);
  assert.match(read("components/analytics/analytics-api.ts"), /\/api\/v1\/admin\/analytics/);
});

test("Admin giải ngân có Loại đối soát + Ngày giải ngân; analytics có UTM source & campaign", () => {
  hasAll(
    read("app/admin/page.tsx"),
    ["Loại đối soát", "Ngày giải ngân", "releasedAt", 'rel="noopener noreferrer"'],
    "admin",
  );
  hasAll(
    read("components/portal/PortalKit.tsx"),
    ['COMPLETED_STAY: "Lưu trú hoàn tất"', 'CANCELLATION_RETAINED: "Giữ lại do hủy đơn"'],
    "PortalKit",
  );
  hasAll(
    read("components/analytics/AnalyticsSlot.tsx"),
    ["utm_source", "utm_campaign", "trafficByCampaign"],
    "AnalyticsSlot",
  );
});

test("Host portal: HOST-only (không flash HOST cho ADMIN), lọc đơn, phân trang, đối soát toàn bộ", () => {
  const host = read("app/host/page.tsx");
  assert.doesNotMatch(host, /roleLabel=\{?"ADMIN/);
  hasAll(
    host,
    [
      'user?.role === "HOST"',
      "if (authLoading)",
      'href: "/admin"',
      "/register?role=HOST",
      "payoutSummary()",
      "paidTotal",
      "pendingTotal",
      "PAYOUT_PAGE_SIZE = 15",
      "api.host.payouts(pPage - 1, PAYOUT_PAGE_SIZE)",
      "<Pagination",
      'setTab("homestays")',
      "if (submitting) return",
      "Chờ check-in",
      "Hoàn thành",
      "Đã hủy",
      "Tất cả",
    ],
    "host",
  );
  assert.equal(
    host.match(/const refreshHomestays = useCallback\([\s\S]*?\}, \[(.*?)\]\);/)?.[1],
    "",
  );
});

test("Form Homestay auto-fill Lat/Lng + xem trước ảnh; Panel phòng CRUD đầy đủ", () => {
  hasAll(
    read("components/portal/HostHomestayForm.tsx"),
    [
      "centerLat",
      "centerLng",
      "address",
      "description",
      "thumbnailUrl",
      "galleryUrls",
      "safeImageUrl",
    ],
    "HostHomestayForm",
  );
  hasAll(
    read("components/portal/HostRoomPanel.tsx"),
    [
      "createRoomType",
      "updateRoomType",
      "deleteRoomType",
      "createRoom",
      "updateRoom",
      "deleteRoom",
      "roomCode",
      "isActive",
      "amenities",
    ],
    "HostRoomPanel",
  );
});

test("safeImageUrl chặn URL nguy hiểm; tooltip escape XSS; không dùng HTML thô", async () => {
  assert.match(read("components/portal/PortalKit.tsx"), /safeImageUrl[\s\S]*safeMediaUrl/);
  const { safeMediaUrl } = await import(new URL("../src/lib/media.ts", import.meta.url));
  for (const ok of ["https://a.vn/x.jpg", "http://a.vn/x.jpg", "/images/a.jpg"])
    assert.ok(safeMediaUrl(ok), ok);
  for (const bad of [
    "javascript:alert(1)",
    "data:image/png;base64,AA",
    "//evil.com/x.png",
    "/\\evil.com",
    "vbscript:x",
  ])
    assert.equal(safeMediaUrl(bad), null, bad);
  assert.match(read("components/analytics/ZoneGeoMap.tsx"), /esc\(z\.zoneName\)/);
  assert.match(read("components/analytics/AnalyticsSlot.tsx"), /esc\(title\)/);
  for (const f of [
    "app/host/page.tsx",
    "app/admin/page.tsx",
    "components/analytics/AnalyticsSlot.tsx",
    "components/blog/BlogContentRenderer.tsx",
  ]) {
    assert.doesNotMatch(read(f), /dangerouslySetInnerHTML|innerHTML/);
  }
});

test("LeafletMap escapeHtml, media.ts 15 ảnh thật, Tracking SDK 5 sự kiện phễu", () => {
  assert.match(read("components/map/LeafletMap.tsx"), /function escapeHtml/);
  const media = read("lib/media.ts");
  assert.doesNotMatch(media, /unsplash\.com/);
  assert.ok(
    new Set([...media.matchAll(/\/images\/homestays\/hs-\d+-[a-z0-9-]+\.jpg/g)].map((m) => m[0]))
      .size >= 15,
  );
  for (const rel of new Set(
    [...media.matchAll(/\/images\/(?:an-giang|homestays)\/[a-z0-9-]+\.jpg/g)].map((m) => m[0]),
  )) {
    assert.ok(existsSync(new URL(`../public${rel}`, import.meta.url)), `Thiếu public${rel}`);
  }
  hasAll(
    read("lib/tracking.ts"),
    [
      "page_view",
      "product_view",
      "add_to_cart",
      "begin_checkout",
      "purchase",
      "utm_source",
      "utm_campaign",
      "device_type",
    ],
    "tracking",
  );
});

test("Host UI chọn nút nhanh: Zone cards, ImageLightbox, Room presets, Lock pills", () => {
  const form = read("components/portal/HostHomestayForm.tsx");
  assert.doesNotMatch(form, /<select\b/);
  assert.doesNotMatch(form, /Chọn từ thư viện/);
  hasAll(
    form,
    [
      "bg-[#1c3d31] text-[#f0d870] border-[#1c3d31]",
      "Đặt lại tâm phân khu",
      "Ảnh bìa",
      "ImageLightbox",
    ],
    "HostHomestayForm button UI",
  );

  const roomPanel = read("components/portal/HostRoomPanel.tsx");
  assert.doesNotMatch(roomPanel, /type="checkbox"/);
  hasAll(
    roomPanel,
    [
      "Phòng Đôi Tiêu Chuẩn",
      "Phòng Deluxe View Núi",
      "Bungalow Vườn Xoài",
      "Phòng Gia Đình",
      "Nhà Sàn Bản Địa",
      "450k",
      "650k",
      "850k",
      "1.2tr",
      "1.6tr",
      "2.2tr",
      "Wi-Fi",
      "Điều hòa",
      "Ban công",
      "View núi",
      "Bữa sáng",
      "Bãi đỗ xe",
      "Bếp riêng",
      "Máy nước nóng",
      "Hồ bơi",
      "Sân vườn",
      "BBQ",
      "P101",
      "P102",
      "P201",
      "BG01",
      "VIP1",
      "Hoạt động",
      "Tạm ngưng",
    ],
    "HostRoomPanel button UI",
  );

  const host = read("app/host/page.tsx");
  assert.doesNotMatch(host, /<select\b/);
  hasAll(
    host,
    [
      "getHomestayImage",
      "getHomestayGallery",
      "ImageLightbox",
      "RoomCalendar",
      "DateFieldVi",
      "allowLockedClick",
      "rangeInclusive",
      "selectedLockedDate",
      "refreshKey",
      "onSelectLockedDate",
      "Quản lý phòng",
      "Xem trang",
      'rel="noopener noreferrer"',
      "Hôm nay",
      "Ngày mai",
      "Cuối tuần này",
      "3 ngày tới",
      "Khách vãng lai",
      "Bảo trì phòng",
      "Gia đình sử dụng",
      "Nghỉ lễ",
      "Mở khóa ngày",
    ],
    "HostPortalPage button UI, Booking-style RoomCalendar & lightbox",
  );

  const cal = read("components/homestay/RoomCalendar.tsx");
  hasAll(
    cal,
    [
      "allowLockedClick",
      "rangeInclusive",
      "selectedLockedDate",
      "refreshKey",
      "onSelectLockedDate",
    ],
    "RoomCalendar optional host props",
  );
});

test("SEO SSR: không dùng useSearchParams gây CSR bailout trên Homestays/Experiences/Detail", () => {
  for (const rel of [
    "app/homestays/HomestaysClient.tsx",
    "app/experiences/ExperiencesClient.tsx",
    "components/homestay/HomestayDetailClient.tsx",
  ]) {
    assert.doesNotMatch(
      read(rel),
      /useSearchParams\s*\(/,
      `${rel} không được gọi useSearchParams()`,
    );
  }
  assert.doesNotMatch(read("app/homestays/page.tsx"), /<Suspense\b/);
  assert.doesNotMatch(read("app/experiences/page.tsx"), /<Suspense\b/);
  assert.doesNotMatch(read("app/homestays/[slug]/page.tsx"), /<Suspense\b/);
  assert.match(read("components/ui/Reveal.tsx"), /useState\(false\)/);
});

test("SEO Technical & Landing Pages: 4 khu vực, /gioi-thieu, feed.xml, manifest, IndexNow, contracts noindex", () => {
  const seo = read("lib/seo.ts");
  hasAll(
    seo,
    [
      "ZONE_SEO_PROFILES",
      "chau-doc",
      "tinh-bien",
      "tri-ton",
      "long-xuyen",
      "buildWebSiteJsonLd",
      "buildOrganizationJsonLd",
      "buildHomestayJsonLd",
      "buildBlogArticleJsonLd",
      "buildDestinationJsonLd",
      "buildExperiencesJsonLd",
      "buildMapAttractionsJsonLd",
      "buildFaqJsonLd",
      "BOT_UA_PATTERN",
      "Google-InspectionTool",
      "EntryPoint",
      "AnGiangStay",
      "Thất Sơn Trails",
    ],
    "lib/seo.ts",
  );

  const keyMatch = seo.match(/INDEXNOW_KEY\s*=\s*"([a-f0-9]+)"/i);
  assert.ok(keyMatch, "Thiếu INDEXNOW_KEY trong lib/seo.ts");
  const keyFile = new URL(`../public/${keyMatch[1]}.txt`, import.meta.url);
  assert.ok(existsSync(keyFile), `Thiếu file xác thực IndexNow public/${keyMatch[1]}.txt`);
  assert.equal(readFileSync(keyFile, "utf8").trim(), keyMatch[1]);

  for (const iconFile of ["apple-touch-icon.png", "icon-192.png", "icon-512.png"]) {
    assert.ok(existsSync(new URL(`../public/${iconFile}`, import.meta.url)), `Thiếu public/${iconFile}`);
  }

  hasAll(
    read("app/robots.ts"),
    ["/khu-vuc", "/gioi-thieu", "/contracts", "/admin", "/api/v1/public/", "sitemap:"],
    "robots.ts",
  );
  hasAll(
    read("app/sitemap.ts"),
    ['dynamic = "force-dynamic"', "/khu-vuc/${z.slug}", "/gioi-thieu", "images"],
    "sitemap.ts",
  );
  hasAll(
    read("app/layout.tsx"),
    [
      "max-image-preview",
      "application/rss+xml",
      "/feed.xml",
      "verification",
      "/apple-touch-icon.png",
    ],
    "layout.tsx",
  );
  hasAll(read("app/contracts/layout.tsx"), ["index: false", "follow: false"], "contracts/layout.tsx");
  hasAll(read("app/manifest.ts"), ["BRAND_NAME", "/icon.svg", "/icon-192.png", "/icon-512.png"], "manifest.ts");
  hasAll(
    read("app/feed.xml/route.ts"),
    ['dynamic = "force-dynamic"', "application/rss+xml", '<rss version="2.0"'],
    "feed.xml",
  );
  hasAll(
    read("app/khu-vuc/[slug]/page.tsx"),
    ['dynamic = "force-dynamic"', "buildDestinationJsonLd", "buildFaqJsonLd", "FaqAccordion"],
    "khu-vuc/[slug]",
  );
  hasAll(
    read("app/homestays/[slug]/page.tsx"),
    ["initialReviews={reviews}", "buildHomestayTitle", "initialCheckIn"],
    "homestays/[slug]",
  );
  hasAll(
    read("app/gioi-thieu/page.tsx"),
    ["AboutPage", "buildOrganizationJsonLd", "buildFaqJsonLd", "FaqAccordion"],
    "gioi-thieu",
  );
  hasAll(
    read("components/layout/SiteFooter.tsx"),
    ["/khu-vuc/chau-doc", "/khu-vuc/tinh-bien", "/khu-vuc/tri-ton", "/khu-vuc/long-xuyen", "/gioi-thieu"],
    "SiteFooter",
  );
  assert.match(read("components/layout/SiteHeader.tsx"), /\/gioi-thieu/);
});

test("SEO/CWV/A11y hardening: htmlLimitedBots, hydration dates, RSS in <head>, favicon.ico, 401 guard, error.tsx", () => {
  const nextCfg = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
  hasAll(
    nextCfg,
    ["htmlLimitedBots:", "poweredByHeader: false", "minimumCacheTTL: 2592000"],
    "next.config.ts",
  );

  // Valid multi-size public/favicon.ico
  const icoPath = new URL("../public/favicon.ico", import.meta.url);
  assert.ok(existsSync(icoPath), "Thiếu public/favicon.ico");
  const icoBuf = readFileSync(icoPath);
  assert.equal(icoBuf.readUInt16LE(0), 0, "ICO reserved header");
  assert.equal(icoBuf.readUInt16LE(2), 1, "ICO type=1");
  assert.ok(icoBuf.readUInt16LE(4) >= 3, "ICO cần ít nhất 3 kích thước (16/32/48)");

  // RSS rendered directly in <head>, not lost by child alternates override
  const layout = read("app/layout.tsx");
  assert.match(layout, /<link[\s\S]*rel="alternate"[\s\S]*type="application\/rss\+xml"/);

  // Conditional spread for robots so googlebot max-image-preview:large is preserved
  for (const rel of ["app/homestays/page.tsx", "app/experiences/page.tsx"]) {
    const s = read(rel);
    assert.doesNotMatch(s, /robots\s*:\s*[^,\n]+\?\s*\{[^}]+\}\s*:\s*undefined/);
    assert.match(s, /\.\.\.\([^)]+\?\s*\{\s*robots:/);
  }

  // Hydration-safe initialTodayIso propagation
  assert.match(read("app/page.tsx"), /initialTodayIso=\{todayIso\}/);
  assert.match(read("components/home/HomeClient.tsx"), /initialTodayIso/);
  assert.match(read("components/homestay/HomestayDetailClient.tsx"), /initialTodayIso=\{todayIso\}/);
  assert.match(read("components/homestay/BookingWidget.tsx"), /initialTodayIso/);

  // Auth 401 guard without storing any token + bot tracking skip
  const authCtx = read("lib/auth-context.tsx");
  hasAll(authCtx, ["ag_has_session", "/account", "/host", "/admin", "/checkout", "/payment"], "auth-context");
  assert.doesNotMatch(authCtx, /accessToken.*localStorage|localStorage.*accessToken/);
  hasAll(read("lib/tracking.ts"), ["navigator.webdriver", "BOT_UA_PATTERN"], "tracking bot guard");

  // Leaflet CSS moved out of globals.css into LeafletMap.tsx
  assert.doesNotMatch(read("app/globals.css"), /leaflet\/dist\/leaflet\.css/);
  assert.match(read("components/map/LeafletMap.tsx"), /leaflet\/dist\/leaflet\.css/);
  assert.match(read("components/map/LeafletMap.tsx"), /role="region"/);

  // ISO-8601 +07:00 helper, RSS address helper, Vietnamese error boundary
  assert.match(read("lib/seo.ts"), /export function toVnIsoDateTime/);
  assert.match(read("app/feed.xml/route.ts"), /getHomestayAddress/);
  hasAll(read("app/error.tsx"), ['"use client"', "reset()"], "app/error.tsx");

  // Accessibility fixes
  assert.match(read("components/homestay/HomestayDetailClient.tsx"), /role="img"/);
  assert.match(read("app/homestays/HomestaysClient.tsx"), /<h2 className="sr-only">/);
  assert.doesNotMatch(read("components/home/VoucherStrip.tsx"), /text-\[#d4af37\]/);
});

test("buildGoogleMapsUrl: 12 điểm tham quan dùng link /maps/place/ đã xác minh, 15 homestay fallback tọa độ", async () => {
  const { buildGoogleMapsUrl, findVerifiedAttractionMapsUrl } = await import(
    new URL("../src/lib/format.ts", import.meta.url)
  );
  const catalog = JSON.parse(
    readFileSync(new URL("../../data-seed/catalog.json", import.meta.url), "utf8"),
  );

  const matchedUrls = new Set();
  for (const [, , name, , lat, lng] of catalog.attractions) {
    const url = buildGoogleMapsUrl(lat, lng, name);
    assert.match(
      url,
      /^https:\/\/www\.google\.com\/maps\/place\//,
      `Điểm tham quan "${name}" phải trả về URL /maps/place/ đã xác minh, nhận được: ${url}`,
    );
    assert.equal(findVerifiedAttractionMapsUrl(name), url);
    matchedUrls.add(url);
  }
  assert.equal(matchedUrls.size, 12, "Phải có đúng 12 URL Google Maps riêng biệt cho 12 điểm tham quan");

  // Khớp không phân biệt hoa thường / dấu tiếng Việt / dấu câu
  assert.match(
    buildGoogleMapsUrl(10.68, 105.08, "mieu ba chua xu - nui sam"),
    /^https:\/\/www\.google\.com\/maps\/place\/Lady\+Temple/,
  );
  assert.match(
    buildGoogleMapsUrl(10.58, 105.05, "RUNG TRAM TRA SU"),
    /^https:\/\/www\.google\.com\/maps\/place\/Tra\+Su\+Cajuput\+Forest/,
  );

  // Tất cả 15 homestay và trường hợp không truyền label đều fallback về tọa độ
  for (const hs of catalog.homestays) {
    const expected = `https://www.google.com/maps/search/?api=1&query=${Number(hs.lat)},${Number(hs.lng)}`;
    assert.equal(
      buildGoogleMapsUrl(hs.lat, hs.lng, hs.name),
      expected,
      `Homestay "${hs.name}" không được khớp nhầm sang điểm tham quan`,
    );
    assert.equal(findVerifiedAttractionMapsUrl(hs.name), null);
  }
  assert.equal(
    buildGoogleMapsUrl("10.678800", "105.080900"),
    "https://www.google.com/maps/search/?api=1&query=10.6788,105.0809",
  );

  // Các caller truyền label đúng cách
  assert.match(read("app/map/MapClient.tsx"), /buildGoogleMapsUrl\(selected\.lat,\s*selected\.lng,\s*selected\.title\)/);
  assert.match(read("app/khu-vuc/[slug]/page.tsx"), /buildGoogleMapsUrl\(at\.lat,\s*at\.lng,\s*at\.name\)/);
  hasAll(
    read("components/homestay/HomestayDetailClient.tsx"),
    [
      "buildGoogleMapsUrl(homestay.lat, homestay.lng, homestay.name)",
      "findVerifiedAttractionMapsUrl(at.name)",
    ],
    "HomestayDetailClient",
  );
});
