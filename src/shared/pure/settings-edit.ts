import type { Settings, Theme } from '../types';
import { decodeThemeCode } from './theme-code';
import {
  BUILT_IN_THEMES,
  LIGHT_THEME,
  MAX_CUSTOM_THEMES,
  MAX_THEME_NAME_LENGTH,
  findTheme,
  parseTheme,
} from './themes';

export type EditFailure = 'INVALID_THEME' | 'NAME_TAKEN' | 'TOO_MANY' | 'BAD_CODE';
export type EditResult = { ok: true; settings: Settings } | { ok: false; reason: EditFailure };

const isTaken = (settings: Settings, name: string): boolean =>
  [...BUILT_IN_THEMES, ...settings.customThemes].some(
    (t) => t.name.toLowerCase() === name.toLowerCase(),
  );

function withTheme(settings: Settings, theme: Theme): EditResult {
  if (settings.customThemes.length >= MAX_CUSTOM_THEMES) return { ok: false, reason: 'TOO_MANY' };
  return {
    ok: true,
    settings: {
      ...settings,
      customThemes: [...settings.customThemes, theme],
      themeName: theme.name,
    },
  };
}

/** Adds a custom theme and selects it. Names are unique, ignoring case, across all themes. */
export function addCustomTheme(settings: Settings, value: unknown): EditResult {
  const theme = parseTheme(value);
  if (theme === null) return { ok: false, reason: 'INVALID_THEME' };
  if (isTaken(settings, theme.name)) return { ok: false, reason: 'NAME_TAKEN' };
  return withTheme(settings, theme);
}

/** `name`, or `name 2`, `name 3`, ... (kept within the length limit) if it is taken. */
export function uniqueThemeName(settings: Settings, name: string): string {
  if (!isTaken(settings, name)) return name;
  for (let n = 2; ; n++) {
    const suffix = ` ${String(n)}`;
    const candidate = name.slice(0, MAX_THEME_NAME_LENGTH - suffix.length).trimEnd() + suffix;
    if (!isTaken(settings, candidate)) return candidate;
  }
}

/** Adds the theme from a pasted `EBR1:` code (renamed if the name is taken) and selects it. */
export function importThemeCode(settings: Settings, code: string): EditResult {
  const theme = decodeThemeCode(code);
  if (theme === null) return { ok: false, reason: 'BAD_CODE' };
  return withTheme(settings, { ...theme, name: uniqueThemeName(settings, theme.name) });
}

export function selectTheme(settings: Settings, name: string): Settings {
  return findTheme(name, settings.customThemes) === null
    ? settings
    : { ...settings, themeName: name };
}

/** Removes a custom theme; if it was selected, falls back to Light. Built-in themes cannot go. */
export function deleteCustomTheme(settings: Settings, name: string): Settings {
  const customThemes = settings.customThemes.filter((t) => t.name !== name);
  if (customThemes.length === settings.customThemes.length) return settings;
  return {
    ...settings,
    customThemes,
    themeName: settings.themeName === name ? LIGHT_THEME.name : settings.themeName,
  };
}
