import { MAX_NOTE_LENGTH } from './notes';

/** The note window is the normal renderer page loaded with this hash. */
export const NOTE_WINDOW_HASH = 'note';

const MAX_ID_LENGTH = 100;
const MAX_TITLE_LENGTH = 200;

/** What the note window shows when it opens. */
export interface NoteWindowInit {
  tocId: string;
  label: string;
  text: string;
  bookTitle: string;
}

/** An edit made in the note window, as the reader receives it. */
export interface NoteChange {
  tocId: string;
  text: string;
}

/** Validates untrusted data from the renderer; `null` if malformed. Long strings are cut. */
export function parseNoteWindowInit(value: unknown): NoteWindowInit | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const { tocId, label, text, bookTitle } = value as Record<string, unknown>;
  if (typeof tocId !== 'string' || tocId.length === 0 || tocId.length > MAX_ID_LENGTH) return null;
  if (typeof label !== 'string' || typeof text !== 'string' || typeof bookTitle !== 'string') {
    return null;
  }
  return {
    tocId,
    label: label.slice(0, MAX_TITLE_LENGTH),
    text: text.slice(0, MAX_NOTE_LENGTH),
    bookTitle: bookTitle.slice(0, MAX_TITLE_LENGTH),
  };
}

/** The text sent while typing; `null` if it is not a string. */
export function parseNoteText(value: unknown): string | null {
  return typeof value === 'string' ? value.slice(0, MAX_NOTE_LENGTH) : null;
}
