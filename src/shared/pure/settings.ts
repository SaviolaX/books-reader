import type { OverrideMode, Settings } from '../types';
import type { Migration } from './migrate';
import { LIGHT_THEME, findTheme, sanitizeCustomThemes } from './themes';
import { defaultTypography, parseTypography } from './typography';

const DEFAULT_OVERRIDE_MODE: OverrideMode = 'strong';

/** `SETTINGS_MIGRATIONS[i]` turns version `i + 1` into `i + 2`. Version 2 is current. */
export const SETTINGS_MIGRATIONS: readonly Migration[] = [
  // 1 -> 2 (task 4): themes and typography.
  (data) => ({
    ...data,
    themeName: LIGHT_THEME.name,
    customThemes: [],
    typography: defaultTypography(),
    overrideMode: DEFAULT_OVERRIDE_MODE,
  }),
];

export function defaultSettings(): Settings {
  return {
    version: 2,
    themeName: LIGHT_THEME.name,
    customThemes: [],
    typography: defaultTypography(),
    overrideMode: DEFAULT_OVERRIDE_MODE,
  };
}

/**
 * Validates untrusted data (a stored file or IPC). `null` only for a wrong version or a non-object;
 * a bad field falls back to its default so one typo cannot throw away the other settings.
 */
export function parseSettings(value: unknown): Settings | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (v['version'] !== 2) return null;

  const defaults = defaultSettings();
  const customThemes = sanitizeCustomThemes(v['customThemes']);
  const rawName = v['themeName'];
  const themeName =
    typeof rawName === 'string' && findTheme(rawName, customThemes) !== null
      ? rawName
      : defaults.themeName;
  const mode = v['overrideMode'];
  return {
    version: 2,
    themeName,
    customThemes,
    typography: parseTypography(v['typography']),
    overrideMode: mode === 'basic' || mode === 'strong' ? mode : defaults.overrideMode,
  };
}
