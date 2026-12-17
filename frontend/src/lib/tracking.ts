"use client";

/**
 * Event Tracking SDK (SV2 - Tiếp thị số & Đo lường Phễu chuyển đổi 5 bước)
 * Theo dõi: page_view -> product_view -> add_to_cart -> begin_checkout -> purchase
 * Tự động bóc tách & lưu phiên UTM (utm_source, utm_medium, utm_campaign, ref/affiliate)
 * và phân loại thiết bị (DESKTOP / MOBILE / TABLET).
 */

export type FunnelEventType =
  | "page_view"
  | "product_view"
  | "add_to_cart"
  | "begin_checkout"
  | "purchase"
  | "voucher_copy"
  | "blog_homestay_click";

export type DeviceType = "DESKTOP" | "MOBILE" | "TABLET";

export interface UtmAttribution {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  affiliate_code?: string | null;
  landing_path: string;
  captured_at: string;
}

export interface TrackingEventPayload {
  event_id: string;
  session_id: string;
  event_type: FunnelEventType;
  path: string;
  device_type: DeviceType;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  affiliate_code?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

const SESSION_KEY = "ag_tracking_session_id";
const UTM_KEY = "ag_tracking_utm";
const EVENTS_KEY = "ag_tracking_events_log";
const MAX_LOCAL_EVENTS = 120;

export function detectDeviceType(): DeviceType {
  if (typeof window === "undefined") return "DESKTOP";
  const w = window.innerWidth;
  if (w < 768) return "MOBILE";
  if (w < 1024) return "TABLET";
  return "DESKTOP";
}

export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "ssr-session";
  let sid = window.sessionStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

export function captureUtmFromUrl(): UtmAttribution {
  if (typeof window === "undefined") {
    return {
      utm_source: "direct",
      utm_medium: "none",
      utm_campaign: "organic",
      landing_path: "/",
      captured_at: new Date().toISOString(),
    };
  }

  const params = new URLSearchParams(window.location.search);
  const utmSource = params.get("utm_source");
  const utmMedium = params.get("utm_medium");
  const utmCampaign = params.get("utm_campaign");
  const ref = params.get("ref") || params.get("aff");

  if (utmSource || utmMedium || utmCampaign || ref) {
    const fresh: UtmAttribution = {
      utm_source: utmSource || (ref ? "affiliate" : "direct"),
      utm_medium: utmMedium || (ref ? "referral" : "utm"),
      utm_campaign: utmCampaign || (ref ? `aff_${ref}` : "campaign"),
      affiliate_code: ref || null,
      landing_path: window.location.pathname,
      captured_at: new Date().toISOString(),
    };
    window.localStorage.setItem(UTM_KEY, JSON.stringify(fresh));
    return fresh;
  }

  try {
    const saved = window.localStorage.getItem(UTM_KEY);
    if (saved) return JSON.parse(saved) as UtmAttribution;
  } catch {
    // ignore storage errors
  }

  const referrer = document.referrer || "";
  const inferredSource = referrer.includes("google")
    ? "organic_google"
    : referrer.includes("facebook") || referrer.includes("fb.")
    ? "social_facebook"
    : referrer.includes("tiktok")
    ? "social_tiktok"
    : "direct";

  const fallback: UtmAttribution = {
    utm_source: inferredSource,
    utm_medium: inferredSource === "direct" ? "none" : "referral",
    utm_campaign: "always_on",
    affiliate_code: null,
    landing_path: window.location.pathname,
    captured_at: new Date().toISOString(),
  };
  window.localStorage.setItem(UTM_KEY, JSON.stringify(fallback));
  return fallback;
}

export function getRecordedEvents(): TrackingEventPayload[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(EVENTS_KEY);
    return raw ? (JSON.parse(raw) as TrackingEventPayload[]) : [];
  } catch {
    return [];
  }
}

export function trackEvent(
  eventType: FunnelEventType,
  metadata?: Record<string, unknown>
): TrackingEventPayload | null {
  if (typeof window === "undefined") return null;

  const utm = captureUtmFromUrl();
  const payload: TrackingEventPayload = {
    event_id: `ev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    session_id: getOrCreateSessionId(),
    event_type: eventType,
    path: window.location.pathname + window.location.search,
    device_type: detectDeviceType(),
    utm_source: utm.utm_source,
    utm_medium: utm.utm_medium,
    utm_campaign: utm.utm_campaign,
    affiliate_code: utm.affiliate_code,
    metadata,
    created_at: new Date().toISOString(),
  };

  try {
    const current = getRecordedEvents();
    const updated = [payload, ...current].slice(0, MAX_LOCAL_EVENTS);
    window.localStorage.setItem(EVENTS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("ag:tracking-event", { detail: payload }));
  } catch {
    // ignore quota errors
  }

  // Gửi không chặn UI (non-blocking) về Backend /api/v1/public/tracking/events
  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL !== undefined
      ? process.env.NEXT_PUBLIC_API_URL
      : "http://localhost:8081";
  if (process.env.NEXT_PUBLIC_ENABLE_REMOTE_TRACKING !== "false") {
    try {
      const body = JSON.stringify(payload);
      if (navigator.sendBeacon) {
        const blob = new Blob([body], { type: "application/json" });
        navigator.sendBeacon(`${apiUrl}/api/v1/public/tracking/events`, blob);
      } else {
        fetch(`${apiUrl}/api/v1/public/tracking/events`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          keepalive: true,
        }).catch(() => undefined);
      }
    } catch {
      // ignore remote tracking errors
    }
  }

  return payload;
}
