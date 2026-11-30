import type { Note, TocItem } from '../types';

export const MAX_NOTES = 5000;
export const MAX_NOTE_LENGTH = 20_000;
const MAX_LABEL_LENGTH = 200;
const MAX_ID_LENGTH = 100;

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();

function parseNote(value: unknown): Note | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const { tocId, label, text, updatedAt } = value as Record<string, unknown>;
  if (typeof tocId !== 'string' || tocId.length === 0 || tocId.length > MAX_ID_LENGTH) return null;
  if (typeof label !== 'string' || typeof text !== 'string') return null;
  if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt)) return null;
  const body = text.trim();
  if (body === '') return null;
  return {
    tocId,
    label: oneLine(label).slice(0, MAX_LABEL_LENGTH),
    text: body.slice(0, MAX_NOTE_LENGTH),
    updatedAt,
  };
}

/** Validates untrusted data. Bad entries, blank notes and repeated ids are dropped one by one. */
export function parseNotes(value: unknown): Note[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: Note[] = [];
  for (const item of value as unknown[]) {
    const note = parseNote(item);
    if (note === null || seen.has(note.tocId)) continue;
    seen.add(note.tocId);
    result.push(note);
    if (result.length >= MAX_NOTES) break;
  }
  return result;
}

export function getNote(list: readonly Note[], tocId: string): Note | null {
  return list.find((n) => n.tocId === tocId) ?? null;
}

export function removeNote(list: readonly Note[], tocId: string): Note[] {
  return list.filter((n) => n.tocId !== tocId);
}

export interface NewNote {
  tocId: string;
  label: string;
  text: string;
  /** Milliseconds since the epoch. */
  now: number;
}

export type NoteFailure = 'TOO_MANY' | 'INVALID';
export type UpsertResult = { ok: true; notes: Note[] } | { ok: false; reason: NoteFailure };

/** Sets the note of one contents entry. Blank text deletes it. */
export function upsertNote(list: readonly Note[], entry: NewNote): UpsertResult {
  if (entry.tocId.length === 0 || entry.tocId.length > MAX_ID_LENGTH) {
    return { ok: false, reason: 'INVALID' };
  }
  const body = entry.text.trim();
  if (body === '') return { ok: true, notes: removeNote(list, entry.tocId) };

  const note: Note = {
    tocId: entry.tocId,
    label: oneLine(entry.label).slice(0, MAX_LABEL_LENGTH),
    text: body.slice(0, MAX_NOTE_LENGTH),
    updatedAt: entry.now,
  };
  const index = list.findIndex((n) => n.tocId === entry.tocId);
  if (index === -1) {
    if (list.length >= MAX_NOTES) return { ok: false, reason: 'TOO_MANY' };
    return { ok: true, notes: [...list, note] };
  }
  return { ok: true, notes: list.map((n, i) => (i === index ? note : n)) };
}

export interface FlatEntry {
  id: string;
  label: string;
  depth: number;
}

/** The contents tree as one list in contents order. */
export function flattenToc(items: readonly TocItem[], depth = 0): FlatEntry[] {
  const result: FlatEntry[] = [];
  for (const item of items) {
    result.push({ id: item.id, label: item.label, depth });
    result.push(...flattenToc(item.subitems, depth + 1));
  }
  return result;
}

export interface NoteRow {
  note: Note;
  label: string;
  depth: number;
  /** The contents entry of this note no longer exists. */
  orphan: boolean;
}

/** Notes in contents order; notes whose entry is gone come last, in stored order. */
export function orderNotes(toc: readonly TocItem[], notes: readonly Note[]): NoteRow[] {
  const entries = new Map(flattenToc(toc).map((entry, index) => [entry.id, { entry, index }]));
  const known: { index: number; row: NoteRow }[] = [];
  const orphans: NoteRow[] = [];
  for (const note of notes) {
    const found = entries.get(note.tocId);
    if (found) {
      known.push({
        index: found.index,
        row: {
          note,
          label: oneLine(found.entry.label) || note.label,
          depth: found.entry.depth,
          orphan: false,
        },
      });
    } else {
      orphans.push({ note, label: note.label, depth: 0, orphan: true });
    }
  }
  known.sort((a, b) => a.index - b.index);
  return [...known.map((k) => k.row), ...orphans];
}

/** One Markdown document: the book title, then each note under its contents entry. */
export function notesToMarkdown(
  title: string,
  toc: readonly TocItem[],
  notes: readonly Note[],
): string {
  const parts = [`# ${oneLine(title) || 'Notes'}`];
  for (const row of orderNotes(toc, notes)) {
    const level = row.orphan ? 2 : Math.min(6, 2 + row.depth);
    parts.push(`${'#'.repeat(level)} ${oneLine(row.label) || '(untitled)'}\n\n${row.note.text}`);
  }
  return `${parts.join('\n\n')}\n`;
}

/** A safe Windows file name for the export, for example `My Book - notes.md`. */
export function notesFileName(title: string): string {
  const base = title
    .replace(/[\\/:*?"<>|\p{Cc}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, '');
  return `${base === '' ? 'Book' : base} - notes.md`;
}

/** The start of a note on one line, for the list. */
export function noteExcerpt(text: string, max = 80): string {
  const line = oneLine(text);
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}\u2026` : line;
}
