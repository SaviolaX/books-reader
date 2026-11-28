import type { Settings } from '../types';
import type { Migration } from './migrate';

/** `SETTINGS_MIGRATIONS[i]` turns version `i + 1` into `i + 2`. Version 1 is current. */
export const SETTINGS_MIGRATIONS: readonly Migration[] = [];

export function defaultSettings(): Settings {
  return { version: 1 };
}

/** Validates untrusted data (a stored file or IPC). Returns `null` if anything is malformed. */
export function parseSettings(value: unknown): Settings | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  return v['version'] === 1 ? defaultSettings() : null;
}
