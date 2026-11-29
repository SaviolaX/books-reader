import type { OverrideMode, Settings } from '../types';
import type { Migration } from './migrate';
import { defaultPdfSettings, parsePdfSettings } from './pdf-settings';
import { LIGHT_THEME, findTheme, sanitizeCustomThemes } from './themes';
import { defaultTypography, parseTypography } from './typography';

const DEFAULT_OVERRIDE_MODE: OverrideMode = 'strong';

/** `SETTINGS_MIGRATIONS[i]` turns version `i + 1` into `i + 2`. Version 3 is current. */
export const SETTINGS_MIGRATIONS: readonly Migration[] = [
  // 1 -> 2 (task 4): themes and typography.
  (data) => ({
    ...data,
    themeName: LIGHT_THEME.name,
    customThemes: [],
    typography: defaultTypography(),
    overrideMode: DEFAULT_OVERRIDE_MODE,
  }),
  // 2 -> 3 (task 6): PDF display.
  (data) => ({ ...data, pdf: defaultPdfSettings() }),
];

export function defaultSettings(): Settings {
  return {
    version: 3,
    themeName: LIGHT_THEME.name,
    customThemes: [],
    typography: defaultTypography(),
    overrideMode: DEFAULT_OVERRIDE_MODE,
    pdf: defaultPdfSettings(),
  };
}

/**
 * Validates untrusted data (a stored file or IPC). `null` only for a wrong version or a non-object;
 * a bad field falls back to its default so one typo cannot throw away the other settings.
 */
export function parseSettings(value: unknown): Settings | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (v['version'] !== 3) return null;

  const defaults = defaultSettings();
  const customThemes = sanitizeCustomThemes(v['customThemes']);
  const rawName = v['themeName'];
  const themeName =
    typeof rawName === 'string' && findTheme(rawName, customThemes) !== null
      ? rawName
      : defaults.themeName;
  const mode = v['overrideMode'];
  return {
    version: 3,
    themeName,
    customThemes,
    typography: parseTypography(v['typography']),
    overrideMode: mode === 'basic' || mode === 'strong' ? mode : defaults.overrideMode,
    pdf: parsePdfSettings(v['pdf']),
  };
}
