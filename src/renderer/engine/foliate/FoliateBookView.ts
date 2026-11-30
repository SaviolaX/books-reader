import '@renderer/vendor/foliate-js/view.js';
import { buildBookCss } from '@shared/pure/book-css';
import { canonicalizeSupportedExtension } from '@shared/pure/formats';
import { createEdgeGate, type EdgeState } from '@shared/pure/section-scroll';
import type { Appearance, Location, TocItem } from '@shared/types';
import type {
  BookInfo,
  BookView,
  BookViewEvents,
  RelocateEvent,
  SearchHit,
  SearchOptions,
} from '../BookView';

// Minimal shapes of the untyped foliate-js objects we touch. Verified against the vendored commit.
interface FoliateTocItem {
  id: number;
  label?: string;
  href?: string;
  subitems?: FoliateTocItem[];
}

interface FoliateRenderer extends HTMLElement {
  readonly start: number;
  readonly end: number;
  readonly viewSize: number;
  /** True only at the very start / end of the whole book (no adjacent section). */
  readonly atStart: boolean;
  readonly atEnd: boolean;
  setStyles(styles: string): void;
}

interface FoliateBook {
  toc?: FoliateTocItem[];
  metadata?: { title?: unknown; author?: unknown };
  getCover?: () => Promise<Blob | null | undefined> | Blob | null | undefined;
}

interface FoliateRelocateDetail {
  fraction?: number;
  cfi?: string;
  tocItem?: FoliateTocItem | null;
}

interface FoliateSearchOptions {
  query: string;
  matchCase: boolean;
  matchDiacritics: boolean;
  matchWholeWords: boolean;
}

interface FoliateViewElement extends HTMLElement {
  book: FoliateBook;
  renderer: FoliateRenderer;
  lastLocation: FoliateRelocateDetail | null;
  open(file: File): Promise<void>;
  init(options: { lastLocation?: string | undefined; showTextStart?: boolean }): Promise<void>;
  goTo(target: string): Promise<void>;
  next(): Promise<void>;
  prev(): Promise<void>;
  close(): void;
  /** Yields `{ progress }` per section, `{ index, subitems }` for hits, and `'done'`. */
  search(options: FoliateSearchOptions): AsyncIterable<unknown>;
  clearSearch(): void;
}

type Handler<K extends keyof BookViewEvents> = (e: BookViewEvents[K]) => void;

/** Titles and names may be a string or a `{ lang: value }` map (foliate-js metadata schema). */
function plainText(value: unknown): string | null {
  if (typeof value === 'string') return value.trim() || null;
  if (Array.isArray(value)) {
    const parts = value.map(plainText).filter((x): x is string => x !== null);
    return parts.length > 0 ? parts.join(', ') : null;
  }
  if (typeof value === 'object' && value !== null) {
    const o = value as Record<string, unknown>;
    return plainText(o['name'] ?? Object.values(o)[0]);
  }
  return null;
}

/** Reads one `{ cfi, excerpt }` entry of a foliate-js search result; `null` if malformed. */
function hitFrom(item: unknown): SearchHit | null {
  if (typeof item !== 'object' || item === null) return null;
  const { cfi, excerpt } = item as { cfi?: unknown; excerpt?: unknown };
  if (typeof cfi !== 'string' || typeof excerpt !== 'object' || excerpt === null) return null;
  const { pre, match, post } = excerpt as Record<string, unknown>;
  if (typeof pre !== 'string' || typeof match !== 'string' || typeof post !== 'string') return null;
  return { location: { kind: 'cfi', cfi }, excerpt: { pre, match, post } };
}

function convertToc(items: FoliateTocItem[], hrefs: Map<string, string>): TocItem[] {
  return items.map((item) => {
    const id = String(item.id);
    if (item.href !== undefined) hrefs.set(id, item.href);
    return {
      id,
      label: item.label?.trim() ?? '',
      subitems: convertToc(item.subitems ?? [], hrefs),
    };
  });
}

/** EPUB (and later FB2) through foliate-js. Scrolled flow. */
export class FoliateBookView implements BookView {
  private readonly view: FoliateViewElement;
  private readonly hrefs = new Map<string, string>();
  private readonly handlers: { [K in keyof BookViewEvents]: Set<Handler<K>> } = {
    relocate: new Set(),
    zoom: new Set(),
    find: new Set(),
  };
  private readonly edgeGate = createEdgeGate();
  private tocItems: TocItem[] = [];
  private destroyed = false;
  private opened = false;
  private appearance: Appearance | null = null;

  constructor(private readonly container: HTMLElement) {
    this.view = document.createElement('foliate-view') as FoliateViewElement;
    this.view.style.cssText = 'display:block;width:100%;height:100%';
    this.container.append(this.view);
  }

  async open(file: File, start?: Location | null): Promise<BookInfo> {
    const { view } = this;
    view.addEventListener('relocate', (e) => {
      this.emitRelocate((e as CustomEvent<FoliateRelocateDetail>).detail);
    });
    view.addEventListener('load', (e) => {
      const { doc } = (e as CustomEvent<{ doc: Document }>).detail;
      this.watchEdgeWheel(doc);
      this.watchFindKey(doc);
    });
    this.watchEdgeWheel(view);

    const name = canonicalizeSupportedExtension(file.name);
    const foliateFile =
      name === file.name
        ? file
        : new File([file], name, { type: file.type, lastModified: file.lastModified });
    await view.open(foliateFile);
    if (this.destroyed) throw new Error('Book view was destroyed while opening');

    // Set before the first layout so the book never flashes in paginated mode.
    view.renderer.setAttribute('flow', 'scrolled');
    this.opened = true;
    if (this.appearance) this.pushAppearance(this.appearance);

    this.tocItems = convertToc(view.book.toc ?? [], this.hrefs);

    const cfi = start?.kind === 'cfi' ? start.cfi : undefined;
    await view.init({ lastLocation: cfi, showTextStart: false });

    const { metadata } = view.book;
    return {
      title: plainText(metadata?.title) ?? file.name,
      author: plainText(metadata?.author),
    };
  }

  async goTo(location: Location): Promise<void> {
    if (location.kind !== 'cfi') throw new Error('FoliateBookView cannot open a PDF location');
    await this.view.goTo(location.cfi);
  }

  async goToTocItem(id: string): Promise<void> {
    const href = this.hrefs.get(id);
    if (href === undefined) return;
    await this.view.goTo(href);
  }

  getLocation(): Location | null {
    const cfi = this.view.lastLocation?.cfi;
    return cfi ? { kind: 'cfi', cfi } : null;
  }

  next(): Promise<void> {
    return this.view.next();
  }

  prev(): Promise<void> {
    return this.view.prev();
  }

  toc(): TocItem[] {
    return this.tocItems;
  }

  async getCover(): Promise<Blob | null> {
    try {
      return (await this.view.book.getCover?.()) ?? null;
    } catch (error) {
      console.warn('Could not read the cover', error);
      return null;
    }
  }

  applyAppearance(appearance: Appearance): void {
    this.appearance = appearance;
    if (this.opened && !this.destroyed) this.pushAppearance(appearance);
  }

  /** The renderer keeps the styles and re-applies them to every section it loads. */
  private pushAppearance(appearance: Appearance): void {
    const { renderer } = this.view;
    renderer.setStyles(
      buildBookCss(appearance.theme, appearance.typography, appearance.overrideMode),
    );
    renderer.setAttribute('max-inline-size', `${String(appearance.typography.textWidth)}px`);
  }

  /**
   * foliate-js reports hits section by section. Case is matched when asked; diacritics always
   * (it keeps the fast code path and avoids Cyrillic letters like й matching и).
   */
  async *search(query: string, options: SearchOptions): AsyncGenerator<SearchHit> {
    const results = this.view.search({
      query,
      matchCase: options.matchCase,
      matchDiacritics: true,
      matchWholeWords: false,
    });
    for await (const result of results) {
      if (this.destroyed) return;
      if (typeof result !== 'object' || result === null || !('subitems' in result)) continue;
      const { subitems } = result;
      if (!Array.isArray(subitems)) continue;
      for (const item of subitems as unknown[]) {
        const hit = hitFrom(item);
        if (hit !== null) yield hit;
      }
    }
  }

  clearSearch(): void {
    if (this.destroyed) return;
    this.view.clearSearch();
  }

  on<K extends keyof BookViewEvents>(event: K, handler: Handler<K>): () => void {
    const set = this.handlers[event];
    set.add(handler);
    return () => {
      set.delete(handler);
    };
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.handlers.relocate.clear();
    this.handlers.find.clear();
    try {
      this.view.close();
    } catch {
      // Closing before open() finished is harmless.
    }
    this.view.remove();
  }

  private emitRelocate(detail: FoliateRelocateDetail): void {
    if (typeof detail.cfi !== 'string' || typeof detail.fraction !== 'number') return;
    const event: RelocateEvent = {
      location: { kind: 'cfi', cfi: detail.cfi },
      // foliate-js reports the fraction at the start of the visible area, so the true end reads < 100%.
      fraction: this.view.renderer.atEnd ? 1 : Math.min(1, Math.max(0, detail.fraction)),
      tocItemId: detail.tocItem ? String(detail.tocItem.id) : null,
    };
    for (const handler of this.handlers.relocate) handler(event);
  }

  /** Ctrl+F pressed inside a book page (a separate document; the window never sees it). */
  private watchFindKey(doc: Document): void {
    doc.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.code !== 'KeyF') return;
      e.preventDefault();
      for (const handler of this.handlers.find) handler({});
    });
  }

  /** Wheel pushing against a section edge moves to the neighbouring section. */
  private watchEdgeWheel(target: EventTarget): void {
    target.addEventListener(
      'wheel',
      (e) => {
        const { renderer } = this.view;
        // Edge of the current section, and a neighbouring section exists in that direction.
        const edge: EdgeState = {
          atStart: renderer.start <= 0 && !renderer.atStart,
          atEnd: renderer.viewSize - renderer.end <= 2 && !renderer.atEnd,
        };
        const decision = this.edgeGate.push((e as WheelEvent).deltaY, edge, performance.now());
        const move =
          decision === 'next' ? this.view.next() : decision === 'prev' ? this.view.prev() : null;
        move?.catch((error: unknown) => {
          console.warn('Section change failed', error);
        });
      },
      { passive: true },
    );
  }
}
