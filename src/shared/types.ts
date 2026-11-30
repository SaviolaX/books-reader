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

/** A saved position the reader can jump back to. */
export interface Bookmark {
  /** Unique within a book; never shown. */
  id: string;
  location: Location;
  /** Shown in the list; by default the section and progress at the moment it was added. */
  label: string;
  /** Milliseconds since the epoch. */
  createdAt: number;
}

/** The note of one contents entry (one note per entry). */
export interface Note {
  /** Id of the contents entry (see TocItem). */
  tocId: string;
  /** The entry's title when the note was saved; used if the entry no longer exists. */
  label: string;
  text: string;
  /** Milliseconds since the epoch. */
  updatedAt: number;
}

/** Everything stored for one book (`userData/books/<bookId>.json`). */
export interface BookData {
  version: 3;
  position: Location | null;
  /** Newest first. */
  bookmarks: Bookmark[];
  /** At most one per contents entry; order is not meaningful (the UI sorts by contents). */
  notes: Note[];
}

/** App settings (`userData/settings.json`). */
export interface Settings {
  version: 3;
  /** Name of the selected theme, built-in or custom. */
  themeName: string;
  customThemes: Theme[];
  typography: Typography;
  overrideMode: OverrideMode;
  pdf: PdfSettings;
}

/** How hard theme and typography override the styles of the book itself (see book-css). */
export type OverrideMode = 'basic' | 'strong';

/** Everything the engine needs to style a book. */
export interface Appearance {
  theme: Theme;
  typography: Typography;
  overrideMode: OverrideMode;
  pdf: PdfSettings;
}

/** How PDF pages are shown. */
export interface PdfSettings {
  /** Map the white page to the theme background and black text to the theme text color. */
  recolor: boolean;
  /** Page scale (1 = 100%); `null` fits the page width. */
  zoom: number | null;
}

/** A reading theme. Colors are normalized `#rrggbb`. */
export interface Theme {
  name: string;
  bg: string;
  fg: string;
}

/** Text settings applied to the book. `null` means "keep the book's own". */
export interface Typography {
  /** A single font family name (for example `Georgia`). */
  fontFamily: string | null;
  /** Percent of the browser default size. */
  fontSize: number;
  /** Unitless multiplier. */
  lineHeight: number | null;
  /** Maximum text column width in px (scrolled mode). */
  textWidth: number;
}
