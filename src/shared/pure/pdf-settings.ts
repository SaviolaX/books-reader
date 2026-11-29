import type { PdfSettings } from '../types';

/** Smallest and largest page scale (1 = 100%). */
export const PDF_ZOOM_RANGE = { min: 0.25, max: 5 } as const;

export function defaultPdfSettings(): PdfSettings {
  return { recolor: true, zoom: null };
}

/** Keeps a zoom inside the range and at two decimals, so a stored value compares equal when read back. */
export function clampZoom(zoom: number): number {
  const clamped = Math.min(PDF_ZOOM_RANGE.max, Math.max(PDF_ZOOM_RANGE.min, zoom));
  return Math.round(clamped * 100) / 100;
}

/** Never fails: every invalid field falls back to its default. */
export function parsePdfSettings(value: unknown): PdfSettings {
  const defaults = defaultPdfSettings();
  if (typeof value !== 'object' || value === null) return defaults;
  const v = value as Record<string, unknown>;
  const recolor = v['recolor'];
  const zoom = v['zoom'];
  return {
    recolor: typeof recolor === 'boolean' ? recolor : defaults.recolor,
    zoom: typeof zoom === 'number' && Number.isFinite(zoom) ? clampZoom(zoom) : null,
  };
}
