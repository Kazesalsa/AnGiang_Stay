/**
 * Gửi toàn bộ URL trong sitemap.xml lên IndexNow (Bing, DuckDuckGo, Yandex, Seznam, Naver)
 * để tăng tốc thu thập & lập chỉ mục chỉ trong vài giờ sau khi deploy.
 *
 * Cách chạy:
 *   npm run seo:indexnow
 *   npm run seo:indexnow -- --dry-run
 *   SITE_URL=https://thatsontrails.duckdns.org npm run seo:indexnow
 */

const INDEXNOW_KEY = "7a9f4c2e8b1d4a6f9e3c5b7d2a8f1e4c";
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const rawSiteUrl =
  args.find((a) => /^https?:\/\//i.test(a)) ||
  process.env.SITE_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://thatsontrails.duckdns.org";

const siteUrl = rawSiteUrl.replace(/\/+$/, "");
const parsed = new URL(siteUrl);
const host = parsed.host;
const keyLocation = `${siteUrl}/${INDEXNOW_KEY}.txt`;
const sitemapUrl = `${siteUrl}/sitemap.xml`;

async function main() {
  console.log(`IndexNow Submit — Site: ${siteUrl} (dryRun=${dryRun})`);

  // 1. Kiểm tra file khóa IndexNow có truy cập công khai được không
  const keyRes = await fetch(keyLocation, { signal: AbortSignal.timeout(10000) });
  const keyBody = (await keyRes.text()).trim();
  if (!keyRes.ok || keyBody !== INDEXNOW_KEY) {
    console.error(
      `[FAIL] Không xác thực được ${keyLocation} (HTTP ${keyRes.status}). Hãy deploy phiên bản mới có public/${INDEXNOW_KEY}.txt trước.`,
    );
    process.exit(1);
  }
  console.log(`[OK] Đã xác nhận file khóa ${keyLocation}`);

  // 2. Lấy toàn bộ URL từ sitemap.xml
  const smRes = await fetch(sitemapUrl, { signal: AbortSignal.timeout(10000) });
  if (!smRes.ok) {
    console.error(`[FAIL] Không tải được ${sitemapUrl} (HTTP ${smRes.status})`);
    process.exit(1);
  }
  const smXml = await smRes.text();
  const urlList = [...smXml.matchAll(/<loc>([^<]+)<\/loc>/gi)]
    .map((m) => m[1].trim())
    .filter((u) => u.startsWith(siteUrl));

  if (urlList.length === 0) {
    console.error("[FAIL] Không tìm thấy URL hợp lệ trong sitemap.xml");
    process.exit(1);
  }

  console.log(`[OK] Tìm thấy ${urlList.length} URL từ sitemap.xml:`);
  for (const u of urlList) console.log(`  - ${u}`);

  const payload = {
    host,
    key: INDEXNOW_KEY,
    keyLocation,
    urlList,
  };

  if (dryRun) {
    console.log("\n[DRY-RUN] Chưa gửi request tới IndexNow. Payload sẵn sàng:");
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  // 3. Gửi hàng loạt lên IndexNow API
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text().catch(() => "");
  if (res.status === 200 || res.status === 202) {
    console.log(`\n[PASS] IndexNow đã tiếp nhận ${urlList.length} URL (HTTP ${res.status}).`);
  } else {
    console.error(`\n[FAIL] IndexNow trả về HTTP ${res.status}: ${text}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
});
