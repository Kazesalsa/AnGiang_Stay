import { performance } from "node:perf_hooks";
import { writeFileSync } from "node:fs";
import QRCode from "qrcode";

// QA suite: route SSR, SEO/JSON-LD, dịch vụ tích hợp, smoke Backend + RBAC, tải đồng thời.
const FE = process.env.TEST_FRONTEND_URL || "http://localhost:3000";
const BE = process.env.TEST_BACKEND_URL || "http://localhost:8080";
const SLUG = "/homestays/huong-tram-homestay-tra-su";
const BLOG = "/blog/kinh-nghiem-di-rung-tram-tra-su-tinh-bien-tu-a-den-z";

const results = [];
const record = (group, id, name, ok, detail, ms = 0) => {
  const status = ok === null ? "SKIP" : ok ? "PASS" : "FAIL";
  results.push({ group, id, name, status, detail, durationMs: Math.round(ms) });
  console.log(`[${status}] ${id} | ${name} (${Math.round(ms)}ms) — ${detail}`);
};
const timedFetch = async (url, opt = {}) => {
  const t = performance.now();
  const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(10000), ...opt });
  return {
    res,
    text: opt.method === "HEAD" ? "" : await res.text(),
    elapsed: performance.now() - t,
  };
};
const check = async (group, id, name, fn) => {
  const t = performance.now();
  try {
    const [ok, detail] = await fn();
    record(group, id, name, ok, detail, performance.now() - t);
  } catch (err) {
    record(group, id, name, false, `Lỗi: ${err.message}`, performance.now() - t);
  }
};
const jsonLdTypes = (h) =>
  [...h.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map(
    (m) => {
      try {
        return JSON.parse(m[1])["@type"];
      } catch {
        return "INVALID_JSON";
      }
    },
  );
const pct = (a, p) =>
  a.length ? Math.round(a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))]) : 0;

console.log(`ThatSon Trails QA — Frontend: ${FE} | Backend: ${BE}\n`);
const html = new Map();

// 1. Routes & SSR
for (const [id, path, expect] of [
  ["FN-R01", "/", "ThatSon"],
  ["FN-R02", "/homestays", "Homestay"],
  ["FN-R03", SLUG, "Trà Sư"],
  ["FN-R04", "/experiences", "Trải Nghiệm"],
  ["FN-R05", "/map", "Bản Đồ"],
  ["FN-R06", "/blog", "Cẩm Nang"],
  ["FN-R07", BLOG, "Trà Sư"],
  ["FN-R08", "/login", "Đăng Nhập"],
  ["FN-R09", "/register", "Tạo Tài Khoản"],
  ["FN-R10", "/account", "Tài khoản"],
  ["FN-R11", "/host", "HOST"],
  ["FN-R12", "/admin", "ThatSon"],
]) {
  await check("Functional", id, `Route ${path}`, async () => {
    const { res, text } = await timedFetch(FE + path);
    html.set(path, text);
    const err = text.includes("__next_error__") && !text.includes("NEXT_HTTP_ERROR_FALLBACK");
    return [
      res.status === 200 && !err && text.includes(expect),
      `HTTP ${res.status}, chứa "${expect}"=${text.includes(expect)}`,
    ];
  });
}

// 2. SEO & JSON-LD
for (const [id, name, path, testFn] of [
  [
    "SEO-01",
    "robots.txt",
    "/robots.txt",
    (r, t) => r.status === 200 && t.includes("Disallow: /admin") && t.includes("Sitemap:"),
  ],
  [
    "SEO-02",
    "sitemap.xml",
    "/sitemap.xml",
    (r, t) =>
      r.status === 200 &&
      t.includes("<urlset") &&
      t.includes("/homestays/") &&
      t.includes("/blog/"),
  ],
  ["SEO-03", "Brand favicon (/icon.svg)", "/icon.svg", (r) => r.status === 200],
]) {
  await check("SEO", id, name, async () => {
    const { res, text } = await timedFetch(FE + path);
    return [testFn(res, text), `HTTP ${res.status}`];
  });
}
for (const [id, path, req] of [
  ["SEO-04", "/", ["WebSite"]],
  ["SEO-05", SLUG, ["LodgingBusiness", "BreadcrumbList"]],
  ["SEO-06", BLOG, ["Article"]],
]) {
  await check("SEO", id, `Meta + JSON-LD (${path})`, async () => {
    const p = html.get(path) || "",
      found = jsonLdTypes(p);
    const meta =
      p.includes("<title>") &&
      p.includes('name="description"') &&
      p.includes('property="og:title"');
    return [
      meta && req.every((t) => found.includes(t)) && !found.includes("INVALID_JSON"),
      `JSON-LD=[${found}], meta=${meta}`,
    ];
  });
}

// 3. Dịch vụ tích hợp
await check("Services", "SV-01", "OpenStreetMap Tile Service", async () => {
  const r = await fetch("https://tile.openstreetmap.org/10/811/481.png", {
    headers: { "User-Agent": "ThatSonTrails-QA-Test/1.0" },
  });
  return [r.status === 200, `HTTP ${r.status}`];
});
await check("Services", "SV-02", "QR Code Engine", async () => {
  const u = await QRCode.toDataURL(
    JSON.stringify({ platform: "ThatSon Trails", bookingCode: "AGS-TEST-001" }),
  );
  return [u.startsWith("data:image/png;base64,") && u.length > 500, `${u.length} bytes`];
});
await check("Services", "SV-03", "Ảnh địa danh & Homestay (/images/*)", async () => {
  const imgs = [
    "an-giang/att-01-mieu-ba-chua-xu",
    "an-giang/att-04-rung-tram-tra-su",
    "homestays/hs-01-nui-sam-retreat",
    "homestays/hs-06-tra-su-green-retreat",
  ];
  const s = await Promise.all(
    imgs.map((p) => fetch(`${FE}/images/${p}.jpg`, { method: "HEAD" }).then((r) => r.status)),
  );
  return [s.every((x) => x === 200), `statuses=[${s}]`];
});

// 4. Backend & bảo mật
let backendUp = false;
await check("Backend", "BE-01", "Spring Boot Health", async () => {
  try {
    const { res } = await timedFetch(`${BE}/actuator/health`);
    backendUp = res.status === 200;
    return [backendUp, `HTTP ${res.status}`];
  } catch {
    return [null, `Backend chưa chạy tại ${BE} (bỏ qua)`];
  }
});
if (backendUp) {
  for (const [i, p] of [
    "zones",
    "attractions",
    "homestays?page=0&size=6",
    "experiences",
    "vouchers",
    "blogs?page=0&size=5",
    "pricing/rules",
  ].entries()) {
    await check("Backend", `BE-0${i + 2}`, `API /public/${p}`, async () => {
      const { res, text } = await timedFetch(`${BE}/api/v1/public/${p}`);
      return [res.status === 200 && JSON.parse(text).success === true, `HTTP ${res.status}`];
    });
  }
  for (const [id, p] of [
    ["SC-01", "/api/v1/bookings/me"],
    ["SC-02", "/api/v1/admin/users"],
    ["SC-03", "/api/v1/host/bookings"],
    ["SC-04", "/api/v1/host/payouts/summary"],
  ]) {
    await check("Security", id, `Chặn 401 (${p})`, async () => {
      const { res } = await timedFetch(BE + p);
      return [res.status === 401, `HTTP ${res.status}`];
    });
  }
} else record("Security", "SC-01", "Auth/RBAC API guards", null, "Cần Backend để test 401/403");

// 5. Hiệu năng: 2 đợt x 12 request đồng thời
const targets = ["/", "/homestays", SLUG, "/map"],
  latencies = [],
  benchStart = performance.now();
let errors = 0;
for (let w = 0; w < 2; w++) {
  await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      timedFetch(FE + targets[i % targets.length])
        .then(({ res, elapsed }) => {
          if (res.status !== 200) errors++;
          latencies.push(elapsed);
        })
        .catch(() => {
          errors++;
        }),
    ),
  );
}
latencies.sort((a, b) => a - b);
const [p50, p95] = [pct(latencies, 50), pct(latencies, 95)];
const rps = Number(
  (latencies.length / Math.max(0.01, (performance.now() - benchStart) / 1000)).toFixed(1),
);
record(
  "Performance",
  "PF-01",
  `Load test ${latencies.length} requests`,
  errors === 0 && p95 < 2500,
  `err=${errors}/${latencies.length}, p50=${p50}ms, p95=${p95}ms, ${rps} req/s`,
  p95,
);

const count = (s) => results.filter((r) => r.status === s).length;
const summary = {
  pass: count("PASS"),
  fail: count("FAIL"),
  skip: count("SKIP"),
  total: results.length,
};
console.log(
  `\nPASS: ${summary.pass} | FAIL: ${summary.fail} | SKIP: ${summary.skip} | TOTAL: ${summary.total}`,
);
writeFileSync(
  new URL("./last-report.json", import.meta.url),
  JSON.stringify(
    {
      executedAt: new Date().toISOString(),
      frontendUrl: FE,
      backendUrl: BE,
      summary,
      performance: { errors, p50Ms: p50, p95Ms: p95, rps },
      results,
    },
    null,
    2,
  ),
);
process.exit(summary.fail > 0 ? 1 : 0);
