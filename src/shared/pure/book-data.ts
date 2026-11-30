import type { BookData } from '../types';
import { parseBookmarks } from './bookmarks';
import { parseLocation } from './location';
import type { Migration } from './migrate';
import { parseNotes } from './notes';

/** `BOOK_DATA_MIGRATIONS[i]` turns version `i + 1` into `i + 2`. Version 3 is current. */
export const BOOK_DATA_MIGRATIONS: readonly Migration[] = [
  // 1 -> 2 (task 7c): bookmarks.
  (data) => ({ ...data, bookmarks: [] }),
  // 2 -> 3 (task 7d): notes.
  (data) => ({ ...data, notes: [] }),
];

export function emptyBookData(): BookData {
  return { version: 3, position: null, bookmarks: [], notes: [] };
}

/**
 * Validates untrusted data (a stored file or IPC). Returns `null` for a wrong version or a bad
 * position; a bad bookmark or note entry is dropped on its own.
 */
export function parseBookData(value: unknown): BookData | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (v['version'] !== 3) return null;

  const bookmarks = parseBookmarks(v['bookmarks']);
  const notes = parseNotes(v['notes']);
  const rawPosition = v['position'];
  if (rawPosition === null || rawPosition === undefined) {
    return { version: 3, position: null, bookmarks, notes };
  }
  const position = parseLocation(rawPosition);
  return position === null ? null : { version: 3, position, bookmarks, notes };
}
