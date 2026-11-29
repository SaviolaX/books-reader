import type { TocItem } from '../types';

export interface PageToc {
  items: TocItem[];
  /** Page (1-based) of each entry, by id. */
  pageOf: Map<string, number>;
}

/** Contents for a PDF without an outline: "Page N" entries grouped by 10 (50 for long documents). */
export function buildPageToc(pageCount: number): PageToc {
  const items: TocItem[] = [];
  const pageOf = new Map<string, number>();
  const size = pageCount > 200 ? 50 : 10;
  let nextId = 0;
  const makeId = (): string => String(nextId++);

  for (let start = 1; start <= pageCount; start += size) {
    const end = Math.min(pageCount, start + size - 1);
    const groupId = makeId();
    pageOf.set(groupId, start);
    const subitems: TocItem[] = [];
    for (let page = start; page <= end; page++) {
      const id = makeId();
      pageOf.set(id, page);
      subitems.push({ id, label: `Page ${String(page)}`, subitems: [] });
    }
    items.push({
      id: groupId,
      label: start === end ? `Page ${String(start)}` : `Pages ${String(start)}\u2013${String(end)}`,
      subitems,
    });
  }
  return { items, pageOf };
}

/**
 * The contents entry the reader is under: the one with the greatest page not after `page`.
 * On a tie the later entry in contents order wins (same rule as for EPUB).
 */
export function currentTocId(
  entries: readonly { id: string; page: number }[],
  page: number,
): string | null {
  let best: { id: string; page: number } | null = null;
  for (const entry of entries) {
    if (entry.page <= page && (best === null || entry.page >= best.page)) best = entry;
  }
  return best === null ? null : best.id;
}

/**
 * The "top" coordinate (PDF user space, origin bottom-left) an explicit destination points at, or
 * `null` when it has none (Fit, FitV, FitB, FitBV, or an unset value).
 */
export function destTopY(dest: readonly unknown[]): number | null {
  const kind = (dest[1] as { name?: unknown } | null | undefined)?.name;
  const at =
    kind === 'XYZ' ? 3 : kind === 'FitH' || kind === 'FitBH' ? 2 : kind === 'FitR' ? 5 : -1;
  const value = at < 0 ? undefined : dest[at];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Fraction (0 = top, 1 = bottom) of a page whose `view` is [x0, y0, x1, y1] for a PDF-space `top`. */
export function fractionFromTop(top: number | null, view: readonly number[]): number {
  const y0 = view[1];
  const y1 = view[3];
  if (top === null || y0 === undefined || y1 === undefined || y1 <= y0) return 0;
  return Math.min(1, Math.max(0, (y1 - top) / (y1 - y0)));
}
