import type { Location, TocItem } from '@shared/types';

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

export interface BookViewEvents {
  relocate: RelocateEvent;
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
  on<K extends keyof BookViewEvents>(event: K, handler: (e: BookViewEvents[K]) => void): () => void;
  destroy(): void;
}
