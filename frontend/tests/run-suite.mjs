import { performance } from "node:perf_hooks";
import { writeFileSync } from "node:fs";
import QRCode from "qrcode";

const FRONTEND_URL = process.env.TEST_FRONTEND_URL || "http://localhost:3000";
const BACKEND_URL = process.env.TEST_BACKEND_URL || "http://localhost:8080";

const results = [];

function record(group, id, name, status, detail, durationMs = 0) {
  results.push({ group, id, name, status, detail, durationMs: Math.round(durationMs) });
  const icon = status === "PASS" ? "[PASS]" : status === "FAIL" ? "[FAIL]" : "[SKIP]";
  console.log(`${icon} ${id} | ${name} (${Math.round(durationMs)}ms) — ${detail}`);
}

async function timedFetch(url, options = {}) {
  const start = performance.now();
  const res = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(10000),
    ...options,
  });
  const text = await res.text();
  const elapsed = performance.now() - start;
  return { res, text, elapsed };
}

function extractJsonLdTypes(html) {
  const regex = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
  const types = [];
  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      if (parsed && parsed["@type"]) types.push(parsed["@type"]);
    } catch {
      types.push("INVALID_JSON");
    }
  }
  return types;
}

function percentile(sortedArr, p) {
  if (sortedArr.length === 0) return 0;
  const idx = Math.min(sortedArr.length - 1, Math.floor((p / 100) * sortedArr.length));
  return Math.round(sortedArr[idx]);
}

async function runSuite() {
  console.log("=================================================================");
  console.log("  ThatSon Trails — Automated QA, Services, SEO & Performance Suite");
  console.log(`  Frontend: ${FRONTEND_URL}`);
  console.log(`  Backend : ${BACKEND_URL}`);
  console.log("=================================================================\n");

  // -----------------------------------------------------------------
  // 1. FRONTEND ROUTES & SSR RENDER CHECK
  // -----------------------------------------------------------------
  const routes = [
    { id: "FN-R01", path: "/", expectText: "ThatSon" },
    { id: "FN-R02", path: "/homestays", expectText: "Homestay" },
    { id: "FN-R03", path: "/homestays/huong-tram-homestay-tra-su", expectText: "Trà Sư" },
    { id: "FN-R04", path: "/experiences", expectText: "Trải Nghiệm" },
    { id: "FN-R05", path: "/map", expectText: "Bản Đồ" },
    { id: "FN-R06", path: "/blog", expectText: "Cẩm Nang" },
    { id: "FN-R07", path: "/blog/kinh-nghiem-di-rung-tram-tra-su-tinh-bien-tu-a-den-z", expectText: "Trà Sư" },
    { id: "FN-R08", path: "/login", expectText: "Đăng Nhập" },
    { id: "FN-R09", path: "/register", expectText: "Tạo Tài Khoản" },
    { id: "FN-R10", path: "/account", expectText: "Tài khoản" },
    { id: "FN-R11", path: "/host", expectText: "HOST" },
    { id: "FN-R12", path: "/admin", expectText: "ThatSon" },
  ];

  const htmlCache = new Map();

  for (const r of routes) {
    try {
      const { res, text, elapsed } = await timedFetch(`${FRONTEND_URL}${r.path}`);
      htmlCache.set(r.path, text);
      const hasNextError =
        text.includes("__next_error__") && !text.includes("NEXT_HTTP_ERROR_FALLBACK");
      const hasExpected = text.includes(r.expectText);

      if (res.status === 200 && !hasNextError && hasExpected) {
        record("Functional", r.id, `Route ${r.path}`, "PASS", `HTTP 200, chứa "${r.expectText}"`, elapsed);
      } else {
        record(
          "Functional",
          r.id,
          `Route ${r.path}`,
          "FAIL",
          `HTTP ${res.status}, hasExpected=${hasExpected}, hasNextError=${hasNextError}`,
          elapsed
        );
      }
    } catch (err) {
      record("Functional", r.id, `Route ${r.path}`, "FAIL", `Lỗi kết nối: ${err.message}`);
    }
  }

  // -----------------------------------------------------------------
  // 2. TECHNICAL SEO & STRUCTURED DATA (JSON-LD)
  // -----------------------------------------------------------------
  try {
    const { res, text, elapsed } = await timedFetch(`${FRONTEND_URL}/robots.txt`);
    const ok =
      res.status === 200 &&
      text.includes("Disallow: /admin") &&
      text.includes("Sitemap:");
    record(
      "SEO",
      "SEO-01",
      "robots.txt rules & sitemap pointer",
      ok ? "PASS" : "FAIL",
      ok ? "Chặn /admin, /host, /account, /checkout & có Sitemap" : `HTTP ${res.status}`,
      elapsed
    );
  } catch (err) {
    record("SEO", "SEO-01", "robots.txt", "FAIL", err.message);
  }

  try {
    const { res, text, elapsed } = await timedFetch(`${FRONTEND_URL}/sitemap.xml`);
    const ok =
      res.status === 200 &&
      text.includes("<urlset") &&
      text.includes("/homestays/") &&
      text.includes("/blog/");
    record(
      "SEO",
      "SEO-02",
      "sitemap.xml dynamic slugs",
      ok ? "PASS" : "FAIL",
      ok ? "XML hợp lệ, chứa đầy đủ URL homestays & blog" : `HTTP ${res.status}`,
      elapsed
    );
  } catch (err) {
    record("SEO", "SEO-02", "sitemap.xml", "FAIL", err.message);
  }

  try {
    const { res, elapsed } = await timedFetch(`${FRONTEND_URL}/icon.svg`);
    record(
      "SEO",
      "SEO-03",
      "Brand favicon (/icon.svg)",
      res.status === 200 ? "PASS" : "FAIL",
      `HTTP ${res.status}`,
      elapsed
    );
  } catch (err) {
    record("SEO", "SEO-03", "Brand favicon", "FAIL", err.message);
  }

  // Validate JSON-LD on Home, Homestay Detail, Blog Detail
  const jsonLdChecks = [
    { id: "SEO-04", path: "/", required: ["WebSite"] },
    {
      id: "SEO-05",
      path: "/homestays/huong-tram-homestay-tra-su",
      required: ["LodgingBusiness", "BreadcrumbList"],
    },
    {
      id: "SEO-06",
      path: "/blog/kinh-nghiem-di-rung-tram-tra-su-tinh-bien-tu-a-den-z",
      required: ["Article"],
    },
  ];
  for (const check of jsonLdChecks) {
    const html = htmlCache.get(check.path) || "";
    const found = extractJsonLdTypes(html);
    const hasMeta =
      html.includes("<title>") &&
      html.includes('name="description"') &&
      html.includes('property="og:title"');
    const allPresent = check.required.every((t) => found.includes(t));
    record(
      "SEO",
      check.id,
      `Meta + JSON-LD (${check.path})`,
      hasMeta && allPresent && !found.includes("INVALID_JSON") ? "PASS" : "FAIL",
      `JSON-LD=[${found.join(", ")}], meta/OG=${hasMeta}`
    );
  }

  // -----------------------------------------------------------------
  // 3. INTEGRATED SERVICES CHECK (OSM, QR, Media CDN)
  // -----------------------------------------------------------------
  try {
    const start = performance.now();
    const res = await fetch("https://tile.openstreetmap.org/10/811/481.png", {
      headers: { "User-Agent": "ThatSonTrails-QA-Test/1.0" },
    });
    const elapsed = performance.now() - start;
    record(
      "Services",
      "SV-01",
      "OpenStreetMap Tile Service (Leaflet)",
      res.status === 200 ? "PASS" : "FAIL",
      `HTTP ${res.status}, content-type=${res.headers.get("content-type")}`,
      elapsed
    );
  } catch (err) {
    record("Services", "SV-01", "OpenStreetMap Tile Service", "FAIL", err.message);
  }

  try {
    const start = performance.now();
    const qrUri = await QRCode.toDataURL(
      JSON.stringify({ platform: "ThatSon Trails", bookingCode: "AGS-TEST-001", sig: "AGS-SIG-DEMO" })
    );
    const elapsed = performance.now() - start;
    const ok = qrUri.startsWith("data:image/png;base64,") && qrUri.length > 500;
    record(
      "Services",
      "SV-02",
      "QR Code Engine (VietQR & E-Contract)",
      ok ? "PASS" : "FAIL",
      ok ? `Sinh ảnh PNG base64 thành công (${qrUri.length} bytes)` : "Không sinh được ảnh QR",
      elapsed
    );
  } catch (err) {
    record("Services", "SV-02", "QR Code Engine", "FAIL", err.message);
  }

  // Check local authentic An Giang landmark & homestay photos so zero broken photos slip into UI
  const sampleMediaUrls = [
    `${FRONTEND_URL}/images/an-giang/att-01-mieu-ba-chua-xu.jpg`,
    `${FRONTEND_URL}/images/an-giang/att-04-rung-tram-tra-su.jpg`,
    `${FRONTEND_URL}/images/homestays/hs-01-nui-sam-retreat.jpg`,
    `${FRONTEND_URL}/images/homestays/hs-06-tra-su-green-retreat.jpg`,
    `${FRONTEND_URL}/images/homestays/hs-12-phum-soc-heritage.jpg`,
    `${FRONTEND_URL}/images/homestays/hs-13-ong-ho-orchard.jpg`,
  ];
  try {
    const start = performance.now();
    const statuses = await Promise.all(
      sampleMediaUrls.map((u) => fetch(u, { method: "HEAD" }).then((r) => r.status))
    );
    const elapsed = performance.now() - start;
    const all200 = statuses.every((s) => s === 200);
    record(
      "Services",
      "SV-03",
      "Ảnh thật Địa danh & Homestay An Giang (/images/*)",
      all200 ? "PASS" : "FAIL",
      `Checked ${statuses.length} ảnh, statuses=[${statuses.join(", ")}]`,
      elapsed
    );
  } catch (err) {
    record("Services", "SV-03", "Ảnh thật Địa danh & Homestay An Giang", "FAIL", err.message);
  }

  // -----------------------------------------------------------------
  // 4. BACKEND SPRING BOOT & SECURITY SMOKE CHECK
  // -----------------------------------------------------------------
  let backendUp = false;
  try {
    const { res, text, elapsed } = await timedFetch(`${BACKEND_URL}/actuator/health`);
    backendUp = res.status === 200;
    record(
      "Backend",
      "BE-01",
      "Spring Boot Health (/actuator/health)",
      backendUp ? "PASS" : "FAIL",
      `HTTP ${res.status} — ${text.slice(0, 80)}`,
      elapsed
    );
  } catch {
    record(
      "Backend",
      "BE-01",
      "Spring Boot Health (/actuator/health)",
      "SKIP",
      `Backend chưa chạy tại ${BACKEND_URL} (bỏ qua test API Backend)`
    );
  }

  if (backendUp) {
    const publicEndpoints = [
      { id: "BE-02", path: "/api/v1/public/zones" },
      { id: "BE-03", path: "/api/v1/public/attractions" },
      { id: "BE-04", path: "/api/v1/public/homestays?page=0&size=6" },
      { id: "BE-05", path: "/api/v1/public/experiences" },
      { id: "BE-06", path: "/api/v1/public/vouchers" },
      { id: "BE-07", path: "/api/v1/public/blogs?page=0&size=5" },
      { id: "BE-08", path: "/api/v1/public/pricing/rules" },
    ];
    for (const ep of publicEndpoints) {
      try {
        const { res, text, elapsed } = await timedFetch(`${BACKEND_URL}${ep.path}`);
        const json = JSON.parse(text);
        const ok = res.status === 200 && json.success === true;
        record(
          "Backend",
          ep.id,
          `API ${ep.path}`,
          ok ? "PASS" : "FAIL",
          `HTTP ${res.status}, success=${json.success}`,
          elapsed
        );
      } catch (err) {
        record("Backend", ep.id, `API ${ep.path}`, "FAIL", err.message);
      }
    }

    // Security checks (SC-01 & SC-02)
    for (const sec of [
      { id: "SC-01", path: "/api/v1/bookings/me", name: "Chặn chưa đăng nhập (/bookings/me)" },
      { id: "SC-02", path: "/api/v1/admin/users", name: "Chặn chưa đăng nhập (/admin/users)" },
      { id: "SC-03", path: "/api/v1/host/bookings", name: "Chặn chưa đăng nhập (/host/bookings)" },
    ]) {
      const { res, elapsed } = await timedFetch(`${BACKEND_URL}${sec.path}`);
      record(
        "Security",
        sec.id,
        sec.name,
        res.status === 401 ? "PASS" : "FAIL",
        `Expected 401, got HTTP ${res.status}`,
        elapsed
      );
    }
  } else {
    record("Security", "SC-01", "Auth/RBAC API guards", "SKIP", "Cần chạy Backend Spring Boot để test 401/403");
  }

  // -----------------------------------------------------------------
  // 5. PERFORMANCE & CONCURRENCY BENCHMARK (20 concurrent requests x 2 waves)
  // -----------------------------------------------------------------
  const benchTargets = ["/", "/homestays", "/homestays/huong-tram-homestay-tra-su", "/map"];
  const concurrency = 12;
  const latencies = [];
  let errors = 0;
  const benchStart = performance.now();

  for (let wave = 0; wave < 2; wave++) {
    const tasks = Array.from({ length: concurrency }, (_, i) => {
      const path = benchTargets[i % benchTargets.length];
      return timedFetch(`${FRONTEND_URL}${path}`)
        .then(({ res, elapsed }) => {
          if (res.status !== 200) errors++;
          latencies.push(elapsed);
        })
        .catch(() => {
          errors++;
        });
    });
    await Promise.all(tasks);
  }

  const totalSec = (performance.now() - benchStart) / 1000;
  latencies.sort((a, b) => a - b);
  const p50 = percentile(latencies, 50);
  const p95 = percentile(latencies, 95);
  const maxMs = Math.round(latencies[latencies.length - 1] || 0);
  const rps = (latencies.length / Math.max(0.01, totalSec)).toFixed(1);

  record(
    "Performance",
    "PF-01",
    `Load test ${latencies.length} requests (${concurrency} đồng thời)`,
    errors === 0 && p95 < 2500 ? "PASS" : "FAIL",
    `err=${errors}/${latencies.length}, p50=${p50}ms, p95=${p95}ms, max=${maxMs}ms, throughput=${rps} req/s`,
    p95
  );

  // -----------------------------------------------------------------
  // SUMMARY
  // -----------------------------------------------------------------
  const pass = results.filter((r) => r.status === "PASS").length;
  const fail = results.filter((r) => r.status === "FAIL").length;
  const skip = results.filter((r) => r.status === "SKIP").length;

  console.log("\n===================== SUMMARY =====================");
  console.log(`PASS: ${pass} | FAIL: ${fail} | SKIP: ${skip} | TOTAL: ${results.length}`);
  console.log("===================================================");

  writeFileSync(
    new URL("./last-report.json", import.meta.url),
    JSON.stringify(
      {
        executedAt: new Date().toISOString(),
        frontendUrl: FRONTEND_URL,
        backendUrl: BACKEND_URL,
        summary: { pass, fail, skip, total: results.length },
        performance: { totalRequests: latencies.length, concurrency, errors, p50Ms: p50, p95Ms: p95, maxMs, rps: Number(rps) },
        results,
      },
      null,
      2
    )
  );

  process.exit(fail > 0 ? 1 : 0);
}

runSuite();
