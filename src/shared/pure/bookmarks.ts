import type { Bookmark, Location } from '../types';
import { sameSpot } from './history';
import { parseLocation } from './location';

export const MAX_BOOKMARKS = 500;
export const MAX_LABEL_LENGTH = 200;
const MAX_ID_LENGTH = 100;

function parseBookmark(value: unknown): Bookmark | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const { id, label, createdAt } = v;
  if (typeof id !== 'string' || id.length === 0 || id.length > MAX_ID_LENGTH) return null;
  if (typeof label !== 'string') return null;
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt)) return null;
  const location = parseLocation(v['location']);
  if (location === null) return null;
  return { id, location, label: label.trim().slice(0, MAX_LABEL_LENGTH), createdAt };
}

/** Validates untrusted data. Bad entries and repeated ids are dropped one by one; never fails. */
export function parseBookmarks(value: unknown): Bookmark[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: Bookmark[] = [];
  for (const item of value as unknown[]) {
    const bookmark = parseBookmark(item);
    if (bookmark === null || seen.has(bookmark.id)) continue;
    seen.add(bookmark.id);
    result.push(bookmark);
    if (result.length >= MAX_BOOKMARKS) break;
  }
  return result;
}

export interface NewBookmark {
  id: string;
  location: Location;
  label: string;
  /** Milliseconds since the epoch. */
  now: number;
}

export type AddFailure = 'EXISTS' | 'TOO_MANY';
export type AddResult = { ok: true; bookmarks: Bookmark[] } | { ok: false; reason: AddFailure };

/** Adds the bookmark at the top. Refuses the same spot twice (see `sameSpot`) and too many. */
export function addBookmark(list: readonly Bookmark[], entry: NewBookmark): AddResult {
  if (list.some((b) => sameSpot(b.location, entry.location))) {
    return { ok: false, reason: 'EXISTS' };
  }
  if (list.length >= MAX_BOOKMARKS) {
    return { ok: false, reason: 'TOO_MANY' };
  }
  const bookmark: Bookmark = {
    id: entry.id,
    location: entry.location,
    label: entry.label.trim().slice(0, MAX_LABEL_LENGTH),
    createdAt: entry.now,
  };
  return { ok: true, bookmarks: [bookmark, ...list] };
}

export function removeBookmark(list: readonly Bookmark[], id: string): Bookmark[] {
  return list.filter((b) => b.id !== id);
}

function fallbackTitle(location: Location): string {
  return location.kind === 'pdf' ? `Page ${String(location.page)}` : 'Bookmark';
}

/** "Section name · 40%"; without a section name, "Page N" for PDF or "Bookmark". */
export function defaultBookmarkLabel(
  location: Location,
  section: string | null,
  fraction: number,
): string {
  const named = section?.trim() ?? '';
  const base = named === '' ? fallbackTitle(location) : named;
  const clamped = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
  const suffix = ` \u00b7 ${String(Math.round(clamped * 100))}%`;
  return base.slice(0, MAX_LABEL_LENGTH - suffix.length) + suffix;
}
