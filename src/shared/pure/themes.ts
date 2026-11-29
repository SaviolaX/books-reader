import type { Theme } from '../types';
import { normalizeHexColor, relativeLuminance } from './color';

export const MAX_THEME_NAME_LENGTH = 40;

export const LIGHT_THEME: Theme = { name: 'Light', bg: '#ffffff', fg: '#1a1a1a' };

// Colors are placeholders until the Python app's palette is confirmed.
export const BUILT_IN_THEMES: readonly Theme[] = [
  LIGHT_THEME,
  { name: 'Sepia', bg: '#f4ecd8', fg: '#5b4636' },
  { name: 'Paper', bg: '#fbf8f1', fg: '#2b2b2b' },
  { name: 'Soft Gray', bg: '#e8e8e8', fg: '#2e2e2e' },
  { name: 'Eye Green', bg: '#cce8cf', fg: '#2b3a2e' },
  { name: 'Dark', bg: '#1e1e1e', fg: '#d4d4d4' },
  { name: 'Night', bg: '#000000', fg: '#b0b0b0' },
  { name: 'Charcoal', bg: '#2b2b2b', fg: '#cfcfcf' },
  { name: 'Warm Night', bg: '#1f1a14', fg: '#d8c8a8' },
];

/** Luminance at or above this counts as a light background (mid gray #777 is about 0.18). */
const LIGHT_MIN_LUMINANCE = 0.18;

export type ThemeGroup = 'light' | 'dark';

/** Light or dark by the background's lightness. */
export function themeGroup(theme: Theme): ThemeGroup {
  const bg = normalizeHexColor(theme.bg);
  return bg !== null && relativeLuminance(bg) >= LIGHT_MIN_LUMINANCE ? 'light' : 'dark';
}

/** Validates untrusted data (a stored file, IPC, a pasted code). Returns a normalized theme or `null`. */
export function parseTheme(value: unknown): Theme | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const rawName = v['name'];
  if (typeof rawName !== 'string') return null;
  const name = rawName.trim();
  if (name.length === 0 || name.length > MAX_THEME_NAME_LENGTH) return null;
  const bg = normalizeHexColor(v['bg']);
  const fg = normalizeHexColor(v['fg']);
  return bg === null || fg === null ? null : { name, bg, fg };
}

export const MAX_CUSTOM_THEMES = 50;

const sameName = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** Keeps valid custom themes whose names are still free (not built-in, not used earlier). */
export function sanitizeCustomThemes(value: unknown): Theme[] {
  if (!Array.isArray(value)) return [];
  const result: Theme[] = [];
  for (const item of value as unknown[]) {
    const theme = parseTheme(item);
    if (theme === null) continue;
    const taken = [...BUILT_IN_THEMES, ...result].some((t) => sameName(t.name, theme.name));
    if (!taken) result.push(theme);
    if (result.length >= MAX_CUSTOM_THEMES) break;
  }
  return result;
}

/** Looks a theme up by exact name among custom and built-in themes; `null` if there is none. */
export function findTheme(name: string, custom: readonly Theme[]): Theme | null {
  return [...custom, ...BUILT_IN_THEMES].find((t) => t.name === name) ?? null;
}
