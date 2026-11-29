import { defaultSettings } from '@shared/pure/settings';
import type { Settings } from '@shared/types';

/** Reading must never be blocked by a storage problem, so failures fall back to defaults. */
export async function loadSettings(): Promise<Settings> {
  try {
    const result = await window.ebr.loadSettings();
    if (result.ok) return result.data;
    console.warn('Could not load settings:', result.code);
  } catch (error) {
    console.warn('Could not load settings', error);
  }
  return defaultSettings();
}

export async function saveSettings(settings: Settings): Promise<void> {
  try {
    const result = await window.ebr.saveSettings(settings);
    if (!result.ok) console.warn('Could not save settings:', result.code);
  } catch (error) {
    console.warn('Could not save settings', error);
  }
}
