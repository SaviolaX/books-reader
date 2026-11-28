/** Stable, serializable error codes. The UI maps a code to a human message. */
export type ErrorCode =
  | 'INVALID_REQUEST'
  | 'UNSUPPORTED_FORMAT'
  | 'FILE_TOO_LARGE'
  | 'FILE_NOT_FOUND'
  | 'READ_FAILED'
  | 'INTERNAL';

export type Result<T> = { ok: true; data: T } | { ok: false; code: ErrorCode; message: string };

/** A book file handed from main to the renderer (bytes only, never a path). */
export interface OpenedBook {
  name: string;
  bytes: ArrayBuffer;
}

/**
 * A position in a book, serializable. Bookmarks, Back/Forward, reading position and notes use this,
 * never character offsets.
 */
export type Location =
  { kind: 'cfi'; cfi: string } | { kind: 'pdf'; page: number; fraction: number };

/** One entry of the table of contents. `id` is unique within a book and follows contents order. */
export interface TocItem {
  id: string;
  label: string;
  subitems: TocItem[];
}

/** Everything stored for one book (`userData/books/<bookId>.json`). Bookmarks and notes join later. */
export interface BookData {
  version: 1;
  position: Location | null;
}

/** App settings (`userData/settings.json`). Themes and typography join in task 4. */
export interface Settings {
  version: 1;
}
