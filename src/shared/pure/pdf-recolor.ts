import { normalizeHexColor } from './color';

export interface ChannelMap {
  slope: number;
  intercept: number;
}

/**
 * Linear per-channel map for an SVG `feComponentTransfer`: a white page pixel becomes `bg`, a black
 * one becomes `fg`, everything between is interpolated (out = fg + (bg - fg) * in).
 * Returns `null` if a color is not `#rrggbb`/`#rgb`.
 */
export function recolorMap(
  bg: string,
  fg: string,
): { r: ChannelMap; g: ChannelMap; b: ChannelMap } | null {
  const b = normalizeHexColor(bg);
  const f = normalizeHexColor(fg);
  if (b === null || f === null) return null;
  const channel = (hex: string, shift: number): number =>
    ((parseInt(hex.slice(1), 16) >> shift) & 255) / 255;
  const make = (shift: number): ChannelMap => {
    const fgC = channel(f, shift);
    return { slope: channel(b, shift) - fgC, intercept: fgC };
  };
  return { r: make(16), g: make(8), b: make(0) };
}
