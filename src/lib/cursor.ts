/**
 * Opaque cursors for keyset pagination.
 *
 * Offset pagination drifts when rows are inserted mid-scroll, which on an
 * infinite grid shows the reader duplicates. A keyset cursor carries the last
 * row's sort value plus its id as a tiebreaker, so the next page always starts
 * exactly where the previous one ended.
 *
 * The value is base64url so it survives a URL without escaping, but it is not
 * secret and must never be trusted: `decodeCursor` returns null for anything
 * malformed and callers fall back to the first page.
 */
export type Cursor = {
  /** The sort column's value for the last row of the previous page. */
  value: string | number | null;
  /** Unique tiebreaker so rows with an identical sort value never repeat. */
  id: string;
};

export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

export function decodeCursor(raw: unknown): Cursor | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 512) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof (parsed as Cursor).id !== "string"
    ) {
      return null;
    }
    const { value, id } = parsed as Cursor;
    if (value !== null && typeof value !== "string" && typeof value !== "number") return null;
    return { value, id };
  } catch {
    return null;
  }
}

export type Page<T> = {
  items: T[];
  nextCursor: string | null;
  /** True when another page exists. Cheaper for the UI than comparing lengths. */
  hasMore: boolean;
};

/**
 * Turns `limit + 1` fetched rows into a page of `limit` rows plus a cursor.
 * Fetching one extra row is how we know whether more exist without a COUNT.
 */
export function toPage<T>(
  rows: T[],
  limit: number,
  makeCursor: (row: T) => Cursor,
): Page<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  return {
    items,
    hasMore,
    nextCursor: hasMore && last ? encodeCursor(makeCursor(last)) : null,
  };
}
