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

export interface BookViewEvents {
  relocate: RelocateEvent;
  /** The reader changed the zoom itself (for example Ctrl+wheel); reported once it settles. */
  zoom: ZoomEvent;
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
  /** A small image of the cover, or `null` when the book has none. Never rejects. */
  getCover(): Promise<Blob | null>;
  /** Applies theme and text settings; may be called before `open` and again at any time. */
  applyAppearance(appearance: Appearance): void;
  on<K extends keyof BookViewEvents>(event: K, handler: (e: BookViewEvents[K]) => void): () => void;
  destroy(): void;
}
