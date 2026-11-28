import type { Typography } from '../types';

export const FONT_SIZE_RANGE = { min: 50, max: 300 } as const;
export const LINE_HEIGHT_RANGE = { min: 1, max: 3 } as const;
export const TEXT_WIDTH_RANGE = { min: 400, max: 1600 } as const;

export function defaultTypography(): Typography {
  return { fontFamily: null, fontSize: 100, lineHeight: null, textWidth: 720 };
}

// Letters, digits, spaces, dots and hyphens only: the name ends up inside CSS.
const FONT_NAME = /^[\p{L}\p{N} .-]{1,60}$/u;

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

function numberOr(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? clamp(value, min, max) : fallback;
}

/** Never fails: every invalid field falls back to its default, numbers are clamped. */
export function parseTypography(value: unknown): Typography {
  const defaults = defaultTypography();
  if (typeof value !== 'object' || value === null) return defaults;
  const v = value as Record<string, unknown>;

  const family = typeof v['fontFamily'] === 'string' ? v['fontFamily'].trim() : '';
  const rawLineHeight = v['lineHeight'];
  return {
    fontFamily: FONT_NAME.test(family) ? family : null,
    fontSize: numberOr(v['fontSize'], defaults.fontSize, FONT_SIZE_RANGE.min, FONT_SIZE_RANGE.max),
    lineHeight:
      typeof rawLineHeight === 'number' && Number.isFinite(rawLineHeight)
        ? clamp(rawLineHeight, LINE_HEIGHT_RANGE.min, LINE_HEIGHT_RANGE.max)
        : null,
    textWidth: numberOr(
      v['textWidth'],
      defaults.textWidth,
      TEXT_WIDTH_RANGE.min,
      TEXT_WIDTH_RANGE.max,
    ),
  };
}
