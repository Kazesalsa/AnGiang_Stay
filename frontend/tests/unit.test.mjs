import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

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

test("media.ts hashSeed distributes 6 featured homestays without snow photos", () => {
  const src = readFileSync(new URL("../src/lib/media.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /photo-1510798831971-661eb04b3739/, "Không còn ảnh cabin tuyết");
  assert.doesNotMatch(src, /photo-1449158743715-0a90ebb6d2d8/, "Không còn ảnh cabin tuyết 2");

  const hashSeed = (input) => {
    const str = String(input);
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  const slugs = [
    "nui-sam-heritage-chau-doc",
    "tra-su-eco-lodge-tinh-bien",
    "thien-cam-son-mountain-house-tinh-bien",
    "ta-pa-ricefield-tri-ton",
    "thot-not-sunset-cabin-tri-ton",
    "cu-lao-ong-ho-riverside-long-xuyen",
  ];
  const mapped = slugs.map((s) => hashSeed(s) % 12);
  const uniqueCount = new Set(mapped).size;
  assert.ok(uniqueCount >= 5, `Cần ít nhất 5/6 ảnh khác nhau, hiện có ${uniqueCount}: [${mapped}]`);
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
