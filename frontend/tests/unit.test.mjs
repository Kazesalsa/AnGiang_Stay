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

test("safeImageUrl chặn URL nguy hiểm; tooltip escape XSS; không dùng HTML thô", () => {
  const re = read("components/portal/PortalKit.tsx").match(
    /safeImageUrl[\s\S]*?(\/\^\(https\?[^\n]*?\/i)\.test/,
  )?.[1];
  assert.ok(re);
  const rx = new RegExp(re.slice(1, re.lastIndexOf("/")), "i");
  for (const ok of ["https://a.vn/x.jpg", "http://a.vn/x.jpg", "/images/a.jpg"])
    assert.ok(rx.test(ok), ok);
  for (const bad of [
    "javascript:alert(1)",
    "data:image/png;base64,AA",
    "//evil.com/x.png",
    "/\\evil.com",
    "vbscript:x",
  ])
    assert.ok(!rx.test(bad), bad);
  assert.match(read("components/analytics/ZoneGeoMap.tsx"), /esc\(z\.zoneName\)/);
  assert.match(read("components/analytics/AnalyticsSlot.tsx"), /esc\(title\)/);
  for (const f of [
    "app/host/page.tsx",
    "app/admin/page.tsx",
    "components/analytics/AnalyticsSlot.tsx",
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

test("Host UI chọn nút nhanh: Zone cards, thư viện ảnh + ImageLightbox, Room presets, Lock pills", () => {
  const form = read("components/portal/HostHomestayForm.tsx");
  assert.doesNotMatch(form, /<select\b/);
  hasAll(
    form,
    [
      "bg-[#1c3d31] text-[#f0d870] border-[#1c3d31]",
      "Đặt lại tâm phân khu",
      "Chọn từ thư viện",
      "Nhập URL",
      "HOMESTAY_PHOTO_PRESETS",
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
