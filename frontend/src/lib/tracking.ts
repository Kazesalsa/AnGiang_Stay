"use client";

import { API_BASE_URL } from "@/lib/api";
import { BOT_UA_PATTERN } from "@/lib/seo";

const BOT_UA_RE = new RegExp(`(?:${BOT_UA_PATTERN})`, "i");

function isAutomatedClient(): boolean {
  if (typeof navigator === "undefined") return false;
  return Boolean(navigator.webdriver) || BOT_UA_RE.test(navigator.userAgent || "");
}

export type FunnelEventType =
  | "page_view"
  | "product_view"
  | "add_to_cart"
  | "begin_checkout"
  | "purchase"
  | "voucher_copy"
  | "blog_homestay_click";

type DeviceType = "DESKTOP" | "MOBILE" | "TABLET";
interface UtmAttribution {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  affiliate_code?: string | null;
  landing_path: string;
  captured_at: string;
}

const SESSION_KEY = "ag_tracking_session_id";
const UTM_KEY = "ag_tracking_utm";
const UTM_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 ngày (#71)

function store(kind: "local" | "session", key: string, value?: string): string | null {
  try {
    const s = kind === "local" ? window.localStorage : window.sessionStorage;
    if (value === undefined) return s.getItem(key);
    s.setItem(key, value);
  } catch {
    /* chế độ riêng tư / đầy bộ nhớ */
  }
  return null;
}

const randId = (p: string, n: number) =>
  `${p}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 2 + n)}`;
const deviceType = (): DeviceType =>
  typeof window === "undefined"
    ? "DESKTOP"
    : window.innerWidth < 768
      ? "MOBILE"
      : window.innerWidth < 1024
        ? "TABLET"
        : "DESKTOP";

function sessionId(): string {
  if (typeof window === "undefined") return "ssr-session";
  let sid = store("session", SESSION_KEY);
  if (!sid) {
    sid = randId("sess", 6);
    store("session", SESSION_KEY, sid);
  }
  return sid;
}

function recordAffiliateClickOnce(code: string) {
  if (typeof window === "undefined" || !code || isAutomatedClient()) return;
  const key = `ag_aff_clicked_${code.toUpperCase()}`;
  if (store("session", key)) return;
  store("session", key, "1");
  fetch(`${API_BASE_URL}/api/v1/public/affiliates/${encodeURIComponent(code)}/click`, {
    method: "POST",
    keepalive: true,
  }).catch(() => undefined);
}

/** Đọc UTM/ref từ URL (TTL 30 ngày), tự đếm click Affiliate 1 lần/phiên. */
export function captureUtm(): UtmAttribution {
  const now = new Date().toISOString();
  if (typeof window === "undefined") {
    return {
      utm_source: "direct",
      utm_medium: "none",
      utm_campaign: "organic",
      landing_path: "/",
      captured_at: now,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const [src, med, camp] = ["utm_source", "utm_medium", "utm_campaign"].map((k) =>
    params.get(k)?.trim().slice(0, 100),
  );
  const ref = (params.get("ref") || params.get("aff"))?.trim().slice(0, 40) || null;
  if (ref) recordAffiliateClickOnce(ref);
  if (src || med || camp || ref) {
    const fresh: UtmAttribution = {
      utm_source: src || (ref ? "affiliate" : "direct"),
      utm_medium: med || (ref ? "referral" : "utm"),
      utm_campaign: camp || (ref ? `aff_${ref}` : "campaign"),
      affiliate_code: ref,
      landing_path: window.location.pathname,
      captured_at: now,
    };
    store("local", UTM_KEY, JSON.stringify(fresh));
    return fresh;
  }
  try {
    const saved = store("local", UTM_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as UtmAttribution;
      const age = Date.now() - new Date(parsed.captured_at || 0).getTime();
      if (Number.isFinite(age) && age >= 0 && age <= UTM_TTL_MS) return parsed;
      window.localStorage.removeItem(UTM_KEY);
    }
  } catch {
    /* bỏ qua JSON hỏng */
  }

  const r = document.referrer;
  const inferred = /google/.test(r)
    ? "organic_google"
    : /bing|duckduckgo|coccoc|yahoo/.test(r)
      ? "organic_search"
      : /facebook|fb\./.test(r)
        ? "social_facebook"
        : /tiktok/.test(r)
          ? "social_tiktok"
          : "direct";
  const fallback: UtmAttribution = {
    utm_source: inferred,
    utm_medium: inferred === "direct" ? "none" : "referral",
    utm_campaign: "always_on",
    affiliate_code: null,
    landing_path: window.location.pathname,
    captured_at: now,
  };
  store("local", UTM_KEY, JSON.stringify(fallback));
  return fallback;
}

/** Thuộc tính UTM/affiliate + sessionId/deviceType đính kèm vào api.bookings.create(). */
export function getBookingAttribution() {
  const u = captureUtm();
  return {
    utmSource: u.utm_source,
    utmMedium: u.utm_medium,
    utmCampaign: u.utm_campaign,
    sessionId: sessionId(),
    deviceType: deviceType(),
    ...(u.affiliate_code ? { affiliateCode: u.affiliate_code } : {}),
  };
}

export function trackEvent(eventType: FunnelEventType, metadata?: Record<string, unknown>) {
  if (typeof window === "undefined" || isAutomatedClient()) return null;
  const utm = captureUtm();
  const rawBookingId = metadata?.bookingId ?? metadata?.booking_id;
  const bookingId =
    typeof rawBookingId === "number" && Number.isFinite(rawBookingId) && rawBookingId > 0
      ? rawBookingId
      : undefined;
  const payload = {
    event_id: randId("ev", 4),
    session_id: sessionId(),
    event_type: eventType,
    path: window.location.pathname + window.location.search,
    device_type: deviceType(),
    utm_source: utm.utm_source,
    utm_medium: utm.utm_medium,
    utm_campaign: utm.utm_campaign,
    affiliate_code: utm.affiliate_code,
    ...(bookingId !== undefined ? { booking_id: bookingId } : {}),
    metadata,
    created_at: new Date().toISOString(),
  };
  if (process.env.NEXT_PUBLIC_ENABLE_REMOTE_TRACKING !== "false") {
    try {
      const url = `${API_BASE_URL}/api/v1/public/tracking/events`;
      const body = JSON.stringify(payload);
      if (!navigator.sendBeacon?.(url, new Blob([body], { type: "application/json" }))) {
        fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          keepalive: true,
        }).catch(() => undefined);
      }
    } catch {
      /* lỗi tracking không ảnh hưởng UI */
    }
  }
  return payload;
}
