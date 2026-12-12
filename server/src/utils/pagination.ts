export interface PaginationMeta {
  currentPage: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ParsedPagination {
  page: number;
  limit: number;
}

const POSITIVE_INT_REGEX = /^[1-9]\d*$/;

export function parsePaginationQuery(
  query: Record<string, unknown>,
  options: { defaultLimit?: number; maxLimit?: number } = {}
): { ok: true; value: ParsedPagination } | { ok: false; message: string } {
  const defaultLimit = options.defaultLimit ?? 12;
  const maxLimit = options.maxLimit ?? 100;

  let page = 1;
  let limit = defaultLimit;

  if (query.page !== undefined && query.page !== '') {
    const rawPage = String(query.page).trim();
    if (!POSITIVE_INT_REGEX.test(rawPage)) {
      return {
        ok: false,
        message: 'Invalid "page" query parameter. Page must be a positive integer starting at 1.'
      };
    }
    page = Number(rawPage);
  }

  if (query.limit !== undefined && query.limit !== '') {
    const rawLimit = String(query.limit).trim();
    if (!POSITIVE_INT_REGEX.test(rawLimit)) {
      return {
        ok: false,
        message: 'Invalid "limit" query parameter. Limit must be a positive integer.'
      };
    }
    limit = Math.min(Number(rawLimit), maxLimit);
  }

  return { ok: true, value: { page, limit } };
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildPaginationMeta(
  requestedPage: number,
  limit: number,
  totalItems: number
): { skip: number; limit: number; pagination: PaginationMeta } {
  const safeTotal = Math.max(0, totalItems);
  const totalPages = safeTotal > 0 ? Math.ceil(safeTotal / limit) : 0;
  const currentPage = totalPages > 0 ? Math.min(Math.max(1, requestedPage), totalPages) : 1;
  const skip = (currentPage - 1) * limit;

  return {
    skip,
    limit,
    pagination: {
      currentPage,
      limit,
      totalItems: safeTotal,
      totalPages,
      hasNextPage: totalPages > 0 && currentPage < totalPages,
      hasPreviousPage: totalPages > 0 && currentPage > 1
    }
  };
}
