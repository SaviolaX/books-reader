import type { Theme, Typography } from '../types';
import { normalizeHexColor } from './color';
import { LIGHT_THEME } from './themes';
import { parseTypography } from './typography';

/** `basic`: only `html`/`body`. `strong`: every element (books that color their own text). */
export type OverrideMode = 'basic' | 'strong';

/**
 * CSS injected into every book section through the renderer's `setStyles`. Colors and numbers are
 * re-validated here so nothing unchecked can reach the stylesheet.
 */
export function buildBookCss(theme: Theme, typography: Typography, mode: OverrideMode): string {
  const bg = normalizeHexColor(theme.bg) ?? LIGHT_THEME.bg;
  const fg = normalizeHexColor(theme.fg) ?? LIGHT_THEME.fg;
  const t = parseTypography(typography);
  const family = t.fontFamily === null ? null : `"${t.fontFamily}"`;
  const lineHeight = t.lineHeight === null ? null : String(t.lineHeight);

  const rules: string[] = [
    `html{background:${bg} !important;color:${fg} !important;font-size:${String(t.fontSize)}% !important;}`,
    `body{background:${bg} !important;color:${fg} !important;` +
      (family === null ? '' : `font-family:${family} !important;`) +
      (lineHeight === null ? '' : `line-height:${lineHeight} !important;`) +
      '}',
  ];

  if (mode === 'strong') {
    rules.push(`body *{color:${fg} !important;background-color:transparent !important;}`);
    rules.push('body a:any-link,body a:any-link *{text-decoration:underline !important;}');
    if (family !== null) {
      rules.push(`body :not(code,pre,kbd,samp,tt,code *,pre *){font-family:${family} !important;}`);
    }
    if (lineHeight !== null) rules.push(`body *{line-height:${lineHeight} !important;}`);
  }

  return rules.join('\n');
}
