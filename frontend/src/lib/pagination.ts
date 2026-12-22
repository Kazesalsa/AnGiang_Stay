export const DEFAULT_PAGE_SIZE = 10;
export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

type ParamSource =
  URLSearchParams | { get: (key: string) => string | null } | Record<string, string | undefined>;

/** Đọc `page` (1-based) và `limit` từ URLSearchParams/object; trả thêm chỉ số trang 0-based cho API Spring. */
export function parsePaginationParams(input: ParamSource, defaultLimit = DEFAULT_PAGE_SIZE) {
  const read = (key: string) =>
    "get" in input && typeof input.get === "function"
      ? input.get(key)
      : (input as Record<string, string | undefined>)[key];
  const page = Number.parseInt(read("page") || "", 10);
  const limit = Number.parseInt(read("limit") || "", 10);
  const safePage = page >= 1 ? page : 1;
  const safeLimit = limit >= 1 && limit <= 100 ? limit : defaultLimit;
  return {
    page: safePage,
    limit: safeLimit,
    apiPage: safePage - 1,
    offset: (safePage - 1) * safeLimit,
  };
}

/** "Hiển thị 1–10 / 58 kết quả" */
export function formatPaginationSummary(page: number, limit: number, total: number): string {
  if (total <= 0) return "Hiển thị 0 / 0 kết quả";
  const from = Math.min((Math.max(1, page) - 1) * limit + 1, total);
  return `Hiển thị ${from}–${Math.min(Math.max(1, page) * limit, total)} / ${total} kết quả`;
}

/** Danh sách nút số trang, chèn "ellipsis" khi có nhiều trang. */
export function getVisiblePageNumbers(
  current: number,
  totalPages: number,
): Array<number | "ellipsis"> {
  if (totalPages <= 7) return Array.from({ length: Math.max(1, totalPages) }, (_, i) => i + 1);
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  return [
    1,
    ...(start > 2 ? (["ellipsis"] as const) : []),
    ...Array.from({ length: end - start + 1 }, (_, i) => start + i),
    ...(end < totalPages - 1 ? (["ellipsis"] as const) : []),
    totalPages,
  ];
}
