import { describe, expect, it } from 'vitest';
import {
  documentFraction,
  layoutPages,
  locateOffset,
  offsetOf,
  visibleRange,
} from '@shared/pure/pdf-layout';

const { slots, total } = layoutPages([100, 200, 100], 10);

describe('layoutPages', () => {
  it('stacks pages with gaps', () => {
    expect(slots).toEqual([
      { top: 0, height: 100 },
      { top: 110, height: 200 },
      { top: 320, height: 100 },
    ]);
    expect(total).toBe(420);
    expect(layoutPages([])).toEqual({ slots: [], total: 0 });
  });
});

describe('locateOffset / offsetOf', () => {
  it('finds page and fraction; a gap counts as the end of the page above', () => {
    expect(locateOffset(slots, 0)).toEqual({ page: 1, fraction: 0 });
    expect(locateOffset(slots, 55)).toEqual({ page: 1, fraction: 0.55 });
    expect(locateOffset(slots, 105)).toEqual({ page: 1, fraction: 1 });
    expect(locateOffset(slots, 210)).toEqual({ page: 2, fraction: 0.5 });
    expect(locateOffset(slots, -50)).toEqual({ page: 1, fraction: 0 });
    expect(locateOffset(slots, 9999)).toEqual({ page: 3, fraction: 1 });
    expect(locateOffset([], 5)).toEqual({ page: 1, fraction: 0 });
  });

  it('round-trips and clamps', () => {
    for (const [page, fraction] of [
      [1, 0],
      [2, 0.25],
      [3, 0.9],
    ] as const) {
      const r = locateOffset(slots, offsetOf(slots, page, fraction));
      expect(r.page).toBe(page);
      expect(r.fraction).toBeCloseTo(fraction, 9);
    }
    expect(offsetOf(slots, 99, 5)).toBe(420);
    expect(offsetOf(slots, 0, -1)).toBe(0);
  });
});

describe('visibleRange', () => {
  it('returns the intersecting pages, widened by the overscan', () => {
    expect(visibleRange(slots, 0, 50)).toEqual([0, 0]);
    expect(visibleRange(slots, 105, 115)).toEqual([1, 1]);
    expect(visibleRange(slots, 90, 330, 0)).toEqual([0, 2]);
    expect(visibleRange(slots, 150, 160, 1)).toEqual([0, 2]);
    expect(visibleRange([], 0, 10)).toBeNull();
  });
});

describe('documentFraction', () => {
  it('maps a page position to 0..1', () => {
    expect(documentFraction(1, 0, 10)).toBe(0);
    expect(documentFraction(5, 0.5, 10)).toBe(0.45);
    expect(documentFraction(10, 1, 10)).toBe(1);
    expect(documentFraction(1, 0, 0)).toBe(0);
  });
});
