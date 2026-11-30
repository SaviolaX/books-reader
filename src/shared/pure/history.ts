import type { Location } from '../types';

/** Back/Forward stacks of reading positions (main view only). Immutable: every call returns new data. */
export interface NavHistory {
  back: readonly Location[];
  forward: readonly Location[];
}

export const MAX_HISTORY = 100;

/** Page fractions closer than this count as the same spot (a scroll rounds to whole pixels). */
const SAME_PAGE_FRACTION = 0.01;

export function emptyHistory(): NavHistory {
  return { back: [], forward: [] };
}

export function sameSpot(a: Location, b: Location): boolean {
  if (a.kind === 'cfi') return b.kind === 'cfi' && a.cfi === b.cfi;
  return (
    b.kind === 'pdf' && a.page === b.page && Math.abs(a.fraction - b.fraction) < SAME_PAGE_FRACTION
  );
}

/** Call right BEFORE a jump. Starts a new branch, so Forward is cleared. */
export function remember(history: NavHistory, current: Location | null): NavHistory {
  if (current === null) return { back: history.back, forward: [] };
  const top = history.back.at(-1);
  if (top !== undefined && sameSpot(top, current)) return { back: history.back, forward: [] };
  return { back: [...history.back, current].slice(-MAX_HISTORY), forward: [] };
}

/** Call once the jump has landed: a jump that ended where it started leaves no Back entry. */
export function settle(history: NavHistory, landing: Location): NavHistory {
  const top = history.back.at(-1);
  if (top === undefined || !sameSpot(top, landing)) return history;
  return { back: history.back.slice(0, -1), forward: history.forward };
}

export interface HistoryStep {
  history: NavHistory;
  target: Location;
}

export function goBack(history: NavHistory, current: Location): HistoryStep | null {
  const target = history.back.at(-1);
  if (target === undefined) return null;
  return {
    target,
    history: {
      back: history.back.slice(0, -1),
      forward: [...history.forward, current].slice(-MAX_HISTORY),
    },
  };
}

export function goForward(history: NavHistory, current: Location): HistoryStep | null {
  const target = history.forward.at(-1);
  if (target === undefined) return null;
  return {
    target,
    history: {
      back: [...history.back, current].slice(-MAX_HISTORY),
      forward: history.forward.slice(0, -1),
    },
  };
}
