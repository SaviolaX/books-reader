/** What the native Bookmarks and Notes menus list, and what a click on them asks the reader to do. */
export const MAX_SHOWN = 30;
const MAX_ENTRIES = 500;
const MAX_ID_LENGTH = 100;
const MAX_LABEL_LENGTH = 200;

export interface MenuEntry {
  id: string;
  label: string;
}

export interface MenuState {
  /** A book is open and displayed; the menus that need one are enabled. */
  bookOpen: boolean;
  /** Newest first. */
  bookmarks: MenuEntry[];
  /** In contents order. */
  notes: MenuEntry[];
}

export type MenuCommand =
  | { kind: 'add-bookmark' }
  | { kind: 'open-bookmark'; id: string }
  | { kind: 'delete-bookmark'; id: string }
  | { kind: 'edit-note' }
  | { kind: 'open-note'; id: string }
  | { kind: 'delete-note'; id: string }
  | { kind: 'copy-notes' }
  | { kind: 'save-notes' };

export function emptyMenuState(): MenuState {
  return { bookOpen: false, bookmarks: [], notes: [] };
}

function parseEntries(value: unknown): MenuEntry[] {
  if (!Array.isArray(value)) return [];
  const result: MenuEntry[] = [];
  for (const item of value as unknown[]) {
    if (typeof item !== 'object' || item === null) continue;
    const { id, label } = item as Record<string, unknown>;
    if (typeof id !== 'string' || id.length === 0 || id.length > MAX_ID_LENGTH) continue;
    if (typeof label !== 'string') continue;
    result.push({ id, label: label.replace(/\s+/g, ' ').trim().slice(0, MAX_LABEL_LENGTH) });
    if (result.length >= MAX_ENTRIES) break;
  }
  return result;
}

/** Validates untrusted data from the renderer. Never fails: junk becomes an empty menu. */
export function parseMenuState(value: unknown): MenuState {
  if (typeof value !== 'object' || value === null) return emptyMenuState();
  const v = value as Record<string, unknown>;
  return {
    bookOpen: v['bookOpen'] === true,
    bookmarks: parseEntries(v['bookmarks']),
    notes: parseEntries(v['notes']),
  };
}

/** One menu line: collapsed, shortened, and with `&` doubled (a single `&` is a Windows hotkey). */
export function menuLabel(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line === '') return '(untitled)';
  const short = line.length > 50 ? `${line.slice(0, 49).trimEnd()}\u2026` : line;
  return short.replaceAll('&', '&&');
}
