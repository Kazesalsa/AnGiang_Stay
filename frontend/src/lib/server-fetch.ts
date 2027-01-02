import { SERVER_API_BASE_URL } from "@/lib/api";

export interface PublicFetchResult<T> {
  data: T | null;
  notFound: boolean;
  ok: boolean;
}

const DEFAULT_TIMEOUT_MS = 8000;
const STALE_TTL_MS = 30 * 60 * 1000; // Giữ dữ liệu gần nhất tối đa 30 phút phòng khi EC2 tạm chậm
const staleCache = new Map<string, { data: unknown; storedAt: number }>();

function getStale<T>(key: string): T | null {
  const entry = staleCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.storedAt > STALE_TTL_MS) {
    staleCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setStale(key: string, data: unknown) {
  if (data == null) return;
  if (staleCache.size > 200) {
    const oldest = staleCache.keys().next().value;
    if (oldest) staleCache.delete(oldest);
  }
  staleCache.set(key, { data, storedAt: Date.now() });
}

/**
 * Fetch API công khai từ Server Component với khả năng chống timeout giả 404 cho Googlebot/Bingbot:
 * - Timeout 8 giây (phù hợp EC2 chạy chung JVM + Postgres), tự thử lại 1 lần nếu lỗi mạng/5xx.
 * - Chỉ trả notFound=true khi Backend thực sự phản hồi HTTP 404.
 * - Nếu Backend tạm chậm hoặc quá tải, trả bản stale cache gần nhất thay vì làm rớt trang về 404.
 */
export async function fetchPublicApi<T>(
  path: string,
  options: { revalidateSec?: number; timeoutMs?: number; allowStale?: boolean } = {},
): Promise<PublicFetchResult<T>> {
  const { revalidateSec = 120, timeoutMs = DEFAULT_TIMEOUT_MS, allowStale = true } = options;
  const url = `${SERVER_API_BASE_URL}${path}`;
  const init: RequestInit & { next?: { revalidate: number } } =
    revalidateSec > 0 ? { next: { revalidate: revalidateSec } } : { cache: "no-store" };

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 404) {
        staleCache.delete(path);
        return { data: null, notFound: true, ok: false };
      }
      if (res.ok) {
        const payload = await res.json();
        const data = (payload?.data as T | undefined) ?? null;
        if (allowStale && data != null) setStale(path, data);
        return { data, notFound: false, ok: true };
      }
      if (res.status < 500) {
        return { data: null, notFound: false, ok: false };
      }
    } catch {
      /* thử lại lần 2 bên dưới */
    }
  }

  if (allowStale) {
    const stale = getStale<T>(path);
    if (stale !== null) return { data: stale, notFound: false, ok: true };
  }
  return { data: null, notFound: false, ok: false };
}
