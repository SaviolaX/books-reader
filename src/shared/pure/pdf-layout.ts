/** Vertical gap between pages (px). */
export const PAGE_GAP = 12;

export interface PageSlot {
  top: number;
  height: number;
}

export interface PageLayout {
  slots: PageSlot[];
  /** Total height of all pages and gaps (no outer padding). */
  total: number;
}

/** Stacks pages top to bottom with `gap` between them. */
export function layoutPages(heights: readonly number[], gap: number = PAGE_GAP): PageLayout {
  const slots: PageSlot[] = [];
  let top = 0;
  for (const height of heights) {
    slots.push({ top, height });
    top += height + gap;
  }
  return { slots, total: slots.length === 0 ? 0 : top - gap };
}

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

/** Index (0-based) of the last slot whose top is at or above `offset`; 0 if above all. */
function indexAt(slots: readonly PageSlot[], offset: number): number {
  let lo = 0;
  let hi = slots.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((slots[mid]?.top ?? Infinity) <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** The position (1-based page, fraction 0..1 of that page) at a vertical offset. A gap counts as the end of the page above. */
export function locateOffset(
  slots: readonly PageSlot[],
  offset: number,
): { page: number; fraction: number } {
  if (slots.length === 0) return { page: 1, fraction: 0 };
  const index = indexAt(slots, offset);
  const slot = slots[index];
  if (!slot || slot.height <= 0) return { page: index + 1, fraction: 0 };
  return { page: index + 1, fraction: clamp((offset - slot.top) / slot.height, 0, 1) };
}

/** Inverse of `locateOffset`. Page and fraction are clamped into range. */
export function offsetOf(slots: readonly PageSlot[], page: number, fraction: number): number {
  if (slots.length === 0) return 0;
  const index = clamp(Math.trunc(page) - 1, 0, slots.length - 1);
  const slot = slots[index];
  if (!slot) return 0;
  return slot.top + slot.height * clamp(fraction, 0, 1);
}

/** Indices (0-based, inclusive) of pages that intersect [top, bottom], widened by `overscan` pages. */
export function visibleRange(
  slots: readonly PageSlot[],
  top: number,
  bottom: number,
  overscan = 0,
): [number, number] | null {
  if (slots.length === 0) return null;
  let first = indexAt(slots, top);
  const firstSlot = slots[first];
  if (firstSlot && firstSlot.top + firstSlot.height < top && first < slots.length - 1) first += 1;
  const last = indexAt(slots, bottom);
  return [Math.max(0, first - overscan), Math.min(slots.length - 1, last + overscan)];
}

/** Reading progress of the whole document, 0..1. */
export function documentFraction(page: number, fraction: number, pageCount: number): number {
  if (pageCount <= 0) return 0;
  return clamp((page - 1 + clamp(fraction, 0, 1)) / pageCount, 0, 1);
}
