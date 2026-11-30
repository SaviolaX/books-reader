import type { Excerpt } from '@shared/pure/pdf-search';
import type { Appearance, Location, TocItem } from '@shared/types';

export interface BookInfo {
  title: string;
  author: string | null;
}

export interface RelocateEvent {
  location: Location;
  /** Reading progress of the whole book, 0..1. */
  fraction: number;
  /** Id of the contents entry the position falls under, if any. */
  tocItemId: string | null;
}

export interface ZoomEvent {
  /** Page scale (1 = 100%) the reader zoomed to; `null` means fit width. */
  zoom: number | null;
}

export interface SearchOptions {
  matchCase: boolean;
}

/** One search result: where it is and the text around it. */
export interface SearchHit {
  location: Location;
  excerpt: Excerpt;
}

/** Nothing to carry: the event only says "the user wants to search". */
export type FindEvent = Record<string, never>;

export interface BookViewEvents {
  relocate: RelocateEvent;
  /** The reader changed the zoom itself (for example Ctrl+wheel); reported once it settles. */
  zoom: ZoomEvent;
  /** Ctrl+F was pressed inside the book itself (a separate document the window never sees). */
  find: FindEvent;
}

/**
 * The only way the rest of the app talks to a book (sketch, grows with the roadmap: search, theme,
 * typography arrive with their tasks).
 */
export interface BookView {
  /** Opens the file and shows `start` (or the beginning). Resolves when the book is displayed. */
  open(file: File, start?: Location | null): Promise<BookInfo>;
  goTo(location: Location): Promise<void>;
  goToTocItem(id: string): Promise<void>;
  getLocation(): Location | null;
  next(): Promise<void>;
  prev(): Promise<void>;
  toc(): TocItem[];
  /**
   * Finds `query` in reading order and yields each hit as soon as it is found. Stop iterating
   * to cancel. Hits are not guaranteed to be drawn on the page; use `clearSearch` to remove marks.
   */
  search(query: string, options: SearchOptions): AsyncGenerator<SearchHit>;
  /** Removes whatever the last search drew on the page. */
  clearSearch(): void;
  /** A small image of the cover, or `null` when the book has none. Never rejects. */
  getCover(): Promise<Blob | null>;
  /** Applies theme and text settings; may be called before `open` and again at any time. */
  applyAppearance(appearance: Appearance): void;
  on<K extends keyof BookViewEvents>(event: K, handler: (e: BookViewEvents[K]) => void): () => void;
  destroy(): void;
}
