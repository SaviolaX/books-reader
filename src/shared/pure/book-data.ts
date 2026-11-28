import type { BookData } from '../types';
import { parseLocation } from './location';
import type { Migration } from './migrate';

/** `BOOK_DATA_MIGRATIONS[i]` turns version `i + 1` into `i + 2`. Version 1 is current. */
export const BOOK_DATA_MIGRATIONS: readonly Migration[] = [];

export function emptyBookData(): BookData {
  return { version: 1, position: null };
}

/** Validates untrusted data (a stored file or IPC). Returns `null` if anything is malformed. */
export function parseBookData(value: unknown): BookData | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (v['version'] !== 1) return null;

  const rawPosition = v['position'];
  if (rawPosition === null || rawPosition === undefined) return emptyBookData();
  const position = parseLocation(rawPosition);
  return position === null ? null : { version: 1, position };
}
