import type { Appearance, Settings } from '../types';
import { LIGHT_THEME, findTheme } from './themes';

/** The selected theme (Light if it no longer exists) plus the text settings. */
export function resolveAppearance(settings: Settings): Appearance {
  return {
    theme: findTheme(settings.themeName, settings.customThemes) ?? LIGHT_THEME,
    typography: settings.typography,
    overrideMode: settings.overrideMode,
    pdf: settings.pdf,
  };
}
