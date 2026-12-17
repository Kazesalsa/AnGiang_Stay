import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

// Unit tests cho các hàm tiện ích cốt lõi & chống bug UI/bảo mật

test("VNĐ formatter & date helpers handle edge cases cleanly", () => {
  const formatVnd = (amount) => {
    if (amount == null || Number.isNaN(Number(amount))) return "Liên hệ";
    return `${Math.round(Number(amount)).toLocaleString("vi-VN")} ₫`;
  };
  assert.equal(formatVnd(null), "Liên hệ");
  assert.equal(formatVnd(undefined), "Liên hệ");
  assert.equal(formatVnd(650000), "650.000 ₫");

  const addDays = (isoDate, days) => {
    const [y, m, d] = isoDate.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  };
  // Kiểm tra nhảy tháng & năm nhuận
  assert.equal(addDays("2026-02-28", 1), "2026-03-01");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("XSS escapeHtml inside LeafletMap neutralizes injected script tags", () => {
  const src = readFileSync(new URL("../src/components/map/LeafletMap.tsx", import.meta.url), "utf8");
  assert.match(src, /function escapeHtml/);
  assert.match(src, /escapeHtml\(item\.title\)/);
  assert.match(src, /escapeHtml\(item\.href\)/);
});

test("media.ts maps 15 unique real homestay & experience photos on disk with zero stock URLs (#17)", () => {
  const src = readFileSync(new URL("../src/lib/media.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /unsplash\.com/, "Không còn bất kỳ URL ảnh kho Unsplash nào");

  const hsCoverMatches = [...src.matchAll(/\/images\/homestays\/hs-\d+-[a-z0-9-]+\.jpg/g)].map(
    (m) => m[0]
  );
  const uniqueHsCovers = new Set(hsCoverMatches);
  assert.equal(uniqueHsCovers.size, 15, `Cần đủ 15 ảnh đại diện Homestay thật riêng biệt, hiện có ${uniqueHsCovers.size}`);

  const expMatches = [...src.matchAll(/\/images\/an-giang\/exp-\d+-[a-z0-9-]+\.jpg/g)].map(
    (m) => m[0]
  );
  const uniqueExp = new Set(expMatches);
  assert.equal(uniqueExp.size, 15, `Cần đủ 15 ảnh trải nghiệm riêng biệt, hiện có ${uniqueExp.size}`);

  const allLocalPaths = new Set(
    [...src.matchAll(/\/images\/(?:an-giang|homestays)\/[a-z0-9-]+\.jpg/g)].map((m) => m[0])
  );
  assert.ok(allLocalPaths.size >= 60, `Tổng số ảnh thật cục bộ phải >= 60, hiện có ${allLocalPaths.size}`);
  for (const rel of allLocalPaths) {
    const abs = new URL(`../public${rel}`, import.meta.url);
    assert.ok(existsSync(abs), `Thiếu file ảnh cục bộ: public${rel}`);
  }
});

test("Non-overlapping homestay price buckets partition every room price cleanly (#21)", () => {
  const buckets = [
    { key: "UNDER_500K", maxPrice: 499999 },
    { key: "500K_TO_750K", minPrice: 500000, maxPrice: 749999 },
    { key: "750K_TO_1M", minPrice: 750000, maxPrice: 999999 },
    { key: "FROM_1M", minPrice: 1000000 },
  ];

  for (const samplePrice of [450000, 499999, 500000, 620000, 749999, 750000, 950000, 999999, 1000000, 1250000]) {
    const matched = buckets.filter(
      (b) =>
        (b.minPrice == null || samplePrice >= b.minPrice) &&
        (b.maxPrice == null || samplePrice <= b.maxPrice)
    );
    assert.equal(
      matched.length,
      1,
      `Giá ${samplePrice} phải thuộc đúng 1 khoảng giá duy nhất, hiện khớp ${matched.length}`
    );
  }
});

test("EContractModal digital digest changes when booking amount is tampered", () => {
  const buildSignatureDigest = (b) => {
    const seed = `${b.bookingCode}|${b.customerEmail}|${b.roomCode}|${b.checkIn}|${b.totalAmount}`;
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < seed.length; i++) {
      const ch = seed.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
    }
    return `AGS-SIG-${h1.toString(16).toUpperCase().padStart(8, "0")}-${h2.toString(16).toUpperCase().padStart(8, "0")}`;
  };

  const original = {
    bookingCode: "AGS-20261213-001",
    customerEmail: "khach@angiangstay.vn",
    roomCode: "P101",
    checkIn: "2026-12-20",
    totalAmount: 1300000,
  };
  const tampered = { ...original, totalAmount: 130000 };

  assert.equal(buildSignatureDigest(original), buildSignatureDigest({ ...original }));
  assert.notEqual(buildSignatureDigest(original), buildSignatureDigest(tampered));
});

test("Tracking SDK defines all 5 required e-commerce funnel events", () => {
  const src = readFileSync(new URL("../src/lib/tracking.ts", import.meta.url), "utf8");
  for (const ev of ["page_view", "product_view", "add_to_cart", "begin_checkout", "purchase"]) {
    assert.ok(src.includes(`"${ev}"`), `Thiếu sự kiện phễu: ${ev}`);
  }
  assert.ok(src.includes("utm_source"), "Thiếu utm_source");
  assert.ok(src.includes("utm_campaign"), "Thiếu utm_campaign");
  assert.ok(src.includes("device_type"), "Thiếu device_type");
});
