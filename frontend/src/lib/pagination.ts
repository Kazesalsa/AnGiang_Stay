export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 10;
export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

export interface PaginationParams {
  /** 1-based page number (for URL & UI) */
  page: number;
  /** Items per page */
  limit: number;
  /** 0-based page index (for Spring Boot API) */
  apiPage: number;
  /** Offset = (page - 1) * limit */
  offset: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Parse 1-based `page` and `limit` from URLSearchParams or plain object.
 */
export function parsePaginationParams(
  input: URLSearchParams | { get: (key: string) => string | null } | Record<string, string | undefined>,
  defaultLimit = DEFAULT_PAGE_SIZE
): PaginationParams {
  const rawPage =
    "get" in input && typeof input.get === "function"
      ? input.get("page")
      : (input as Record<string, string | undefined>).page;
  const rawLimit =
    "get" in input && typeof input.get === "function"
      ? input.get("limit")
      : (input as Record<string, string | undefined>).limit;

  const parsedPage = Number.parseInt(rawPage || "", 10);
  const parsedLimit = Number.parseInt(rawLimit || "", 10);

  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : DEFAULT_PAGE;
  const limit =
    Number.isFinite(parsedLimit) && parsedLimit >= 1 && parsedLimit <= 100
      ? parsedLimit
      : defaultLimit;

  return {
    page,
    limit,
    apiPage: page - 1,
    offset: (page - 1) * limit,
  };
}

/**
 * Helper phân trang dùng chung trả về `{ data, total, page, limit, totalPages }`.
 */
export function paginateList<T>(items: T[], page: number, limit: number): PaginatedResult<T> {
  const safeLimit = Math.max(1, Math.min(100, limit));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.max(1, Math.min(page, totalPages));
  const start = (safePage - 1) * safeLimit;
  return {
    data: items.slice(start, start + safeLimit),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages,
  };
}

/**
 * Định dạng chuỗi tóm tắt: "Hiển thị 1–10 / 58 kết quả" hoặc "Không có kết quả nào".
 */
export function formatPaginationSummary(page: number, limit: number, total: number): string {
  if (total <= 0) {
    return "Hiển thị 0 / 0 kết quả";
  }
  const safePage = Math.max(1, page);
  const safeLimit = Math.max(1, limit);
  const from = Math.min((safePage - 1) * safeLimit + 1, total);
  const to = Math.min(safePage * safeLimit, total);
  return `Hiển thị ${from}–${to} / ${total} kết quả`;
}

/**
 * Trả về danh sách nút số trang kèm dấu "..." khi tổng số trang lớn.
 */
export function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number
): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: Math.max(1, totalPages) }, (_, i) => i + 1);
  }

  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < totalPages - 1) pages.push("ellipsis");

  pages.push(totalPages);
  return pages;
}
