/**
 * Scrolled mode in foliate-js stops at the end of each section: only next()/prev() cross into the
 * neighbouring one. This gate turns "the wheel keeps pushing against the edge" into a single
 * deliberate section change, so a stray wheel tick at the edge does not jump.
 */
export interface EdgeState {
  atStart: boolean;
  atEnd: boolean;
}

export interface EdgeGateOptions {
  /** Accumulated wheel delta (px) needed to cross a section edge. */
  threshold: number;
  /** Wheel events further apart than this (ms) start a new push. */
  windowMs: number;
  /** After a crossing, ignore the wheel for this long (ms). */
  cooldownMs: number;
}

export const DEFAULT_EDGE_GATE: EdgeGateOptions = {
  threshold: 150,
  windowMs: 400,
  cooldownMs: 600,
};

export type EdgeDecision = 'next' | 'prev' | null;

export function createEdgeGate(options: EdgeGateOptions = DEFAULT_EDGE_GATE) {
  let accumulated = 0;
  let lastAt = Number.NEGATIVE_INFINITY;
  let blockedUntil = Number.NEGATIVE_INFINITY;

  function reset(): void {
    accumulated = 0;
  }

  return {
    reset,
    /** Feed one wheel event; returns the section change to perform, if any. */
    push(deltaY: number, edge: EdgeState, now: number): EdgeDecision {
      if (now < blockedUntil) return null;

      const direction = deltaY > 0 ? 1 : deltaY < 0 ? -1 : 0;
      const pushing = (direction > 0 && edge.atEnd) || (direction < 0 && edge.atStart);
      if (!pushing) {
        reset();
        return null;
      }

      if (now - lastAt > options.windowMs || Math.sign(accumulated) !== direction) {
        accumulated = 0;
      }
      lastAt = now;
      accumulated += deltaY;

      if (Math.abs(accumulated) < options.threshold) return null;
      reset();
      blockedUntil = now + options.cooldownMs;
      return direction > 0 ? 'next' : 'prev';
    },
  };
}
