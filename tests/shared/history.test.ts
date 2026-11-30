import { describe, expect, it } from 'vitest';
import {
  MAX_HISTORY,
  emptyHistory,
  goBack,
  goForward,
  remember,
  sameSpot,
  settle,
} from '@shared/pure/history';
import type { Location } from '@shared/types';

const cfi = (n: number): Location => ({ kind: 'cfi', cfi: `epubcfi(/6/${String(n)})` });
const pdf = (page: number, fraction = 0): Location => ({ kind: 'pdf', page, fraction });

describe('sameSpot', () => {
  it('compares CFIs exactly and PDF positions with a small tolerance', () => {
    expect(sameSpot(cfi(2), cfi(2))).toBe(true);
    expect(sameSpot(cfi(2), cfi(4))).toBe(false);
    expect(sameSpot(pdf(3, 0.5), pdf(3, 0.505))).toBe(true);
    expect(sameSpot(pdf(3, 0.5), pdf(3, 0.6))).toBe(false);
    expect(sameSpot(pdf(3), pdf(4))).toBe(false);
    expect(sameSpot(cfi(2), pdf(1))).toBe(false);
  });
});

describe('remember / settle', () => {
  it('pushes the position and clears Forward', () => {
    const h = { back: [cfi(2)], forward: [cfi(8)] };
    expect(remember(h, cfi(4))).toEqual({ back: [cfi(2), cfi(4)], forward: [] });
  });

  it('ignores a null position and a repeat of the top entry', () => {
    expect(remember(emptyHistory(), null)).toEqual(emptyHistory());
    const h = { back: [cfi(2)], forward: [] };
    expect(remember(h, cfi(2)).back).toEqual([cfi(2)]);
  });

  it('is bounded', () => {
    let h = emptyHistory();
    for (let i = 0; i < MAX_HISTORY + 20; i++) h = remember(h, pdf(i + 1));
    expect(h.back).toHaveLength(MAX_HISTORY);
    expect(h.back.at(-1)).toEqual(pdf(MAX_HISTORY + 20));
  });

  it('undoes a jump that landed on the same spot, keeps one that moved', () => {
    const h = remember(emptyHistory(), cfi(2));
    expect(settle(h, cfi(2)).back).toEqual([]);
    expect(settle(h, cfi(4)).back).toEqual([cfi(2)]);
  });
});

describe('goBack / goForward', () => {
  it('returns null when there is nowhere to go', () => {
    expect(goBack(emptyHistory(), cfi(1))).toBeNull();
    expect(goForward(emptyHistory(), cfi(1))).toBeNull();
  });

  it('walks back and forth', () => {
    const h = { back: [cfi(2), cfi(4)], forward: [] };
    const back = goBack(h, cfi(6));
    expect(back?.target).toEqual(cfi(4));
    expect(back?.history).toEqual({ back: [cfi(2)], forward: [cfi(6)] });
    const forward = back && goForward(back.history, cfi(4));
    expect(forward?.target).toEqual(cfi(6));
    expect(forward?.history).toEqual({ back: [cfi(2), cfi(4)], forward: [] });
  });
});
