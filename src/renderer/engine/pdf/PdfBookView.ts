import { TextLayer, GlobalWorkerOptions, getDocument } from 'pdfjs-dist';
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import 'pdfjs-dist/web/pdf_viewer.css';
import {
  PAGE_GAP,
  documentFraction,
  layoutPages,
  locateOffset,
  offsetOf,
  visibleRange,
  type PageSlot,
} from '@shared/pure/pdf-layout';
import { recolorMap } from '@shared/pure/pdf-recolor';
import {
  buildPageText,
  findMatches,
  makeExcerpt,
  searchItemsFromContent,
  topAtOffset,
  type Excerpt,
  type PageText,
} from '@shared/pure/pdf-search';
import { PDF_ZOOM_RANGE, clampZoom } from '@shared/pure/pdf-settings';
import { buildPageToc, currentTocId, destTopY, fractionFromTop } from '@shared/pure/pdf-toc';
import type { Appearance, Location, TocItem } from '@shared/types';
import type { BookInfo, BookView, BookViewEvents, RelocateEvent } from '../BookView';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Space around the stack of pages (px). */
const PAD = 16;
/** Width (px) of the cover image. */
const COVER_WIDTH = 400;
/** A zoom the reader made itself is reported once it has been still for this long (ms). */
const ZOOM_REPORT_MS = 400;
/** Pages beyond the visible range (plus overscan) that keep their canvas before being dropped. */
const KEEP_PAGES = 3;
const OVERSCAN = 1;
/** Largest canvas side (px) we ask for; beyond it the browser scales the bitmap. */
const MAX_CANVAS_SIDE = 8192;

type Handler<K extends keyof BookViewEvents> = (e: BookViewEvents[K]) => void;
type OutlineNode = Awaited<ReturnType<PDFDocumentProxy['getOutline']>>[number];
type RefArg = Parameters<PDFDocumentProxy['getPageIndex']>[0];

interface PageView {
  index: number;
  el: HTMLDivElement;
  canvas: HTMLCanvasElement | null;
  textEl: HTMLDivElement | null;
  page: PDFPageProxy | null;
  task: RenderTask | null;
  /** Scale the current canvas was drawn at; 0 = nothing drawn yet. */
  drawnScale: number;
  /** Scale of the render in flight; 0 = none. Stops every scroll frame from restarting it. */
  pendingScale: number;
  /** Bumped to invalidate in-flight work. */
  token: number;
}

interface TocTarget {
  pageIndex: number;
  /** PDF-space top of the destination, if it has one. */
  top: number | null;
}

/** One search result: where it is and the text around it. */
export interface PdfSearchHit {
  location: Location;
  excerpt: Excerpt;
}

interface CachedText extends PageText {
  /** The page's `view` box, to turn a PDF-space y into a fraction of the page. */
  view: number[];
}

let filterCounter = 0;
let workerReady = false;

/** Where pdf.js finds its CMaps, standard fonts, wasm and ICC profiles (copied by the build). */
function assetUrl(name: string): string {
  return new URL(`pdfjs/${name}/`, document.baseURI).href;
}

function isCancel(error: unknown): boolean {
  return error instanceof Error && error.name === 'RenderingCancelledException';
}

const cleanText = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/\p{Cc}/gu, ' ').trim() : '';

/** PDF through pdf.js: continuous scroll, virtualized pages, text layer, theme recolor. */
export class PdfBookView implements BookView {
  private readonly scroller = document.createElement('div');
  private readonly sizer = document.createElement('div');
  private readonly filterId = `ebr-pdf-recolor-${String(++filterCounter)}`;
  private readonly filterFuncs: Record<'r' | 'g' | 'b', SVGElement>;
  private readonly handlers: { [K in keyof BookViewEvents]: Set<Handler<K>> } = {
    relocate: new Set(),
    zoom: new Set(),
  };
  private readonly views = new Map<number, PageView>();
  private readonly resizeObserver: ResizeObserver;

  private doc: PDFDocumentProxy | null = null;
  private pageCount = 0;
  private baseSizes: { w: number; h: number }[] = [];
  private slots: PageSlot[] = [];
  private scale = 1;
  private zoom: number | 'fit-width' = 'fit-width';
  private lastWidth = 0;
  private tocItems: TocItem[] = [];
  private tocEntries: { id: string; page: number }[] = [];
  private tocTargets = new Map<string, TocTarget>();
  private readonly texts = new Map<number, CachedText>();
  private appearance: Appearance | null = null;
  private recolor = true;
  /** Last zoom taken from the settings (`null` = fit width); `undefined` before the first one. */
  private appliedZoom: number | null | undefined = undefined;
  private zoomTimer: ReturnType<typeof setTimeout> | undefined;
  private frame = 0;
  private opened = false;
  private destroyed = false;

  constructor(private readonly container: HTMLElement) {
    Object.assign(this.scroller.style, { height: '100%', overflow: 'auto', position: 'relative' });
    this.sizer.style.position = 'relative';
    const filter = this.createFilter();
    this.filterFuncs = filter.funcs;
    this.scroller.append(this.sizer, filter.svg);
    this.container.append(this.scroller);

    this.scroller.addEventListener('scroll', this.onScroll, { passive: true });
    this.scroller.addEventListener('wheel', this.onWheel, { passive: false });
    this.resizeObserver = new ResizeObserver(() => {
      this.onResize();
    });
    this.resizeObserver.observe(this.scroller);
  }

  // ---- BookView ----------------------------------------------------------------------------

  async open(file: File, start?: Location | null): Promise<BookInfo> {
    if (!workerReady) {
      GlobalWorkerOptions.workerSrc = workerUrl;
      workerReady = true;
    }
    const data = new Uint8Array(await file.arrayBuffer());
    const doc = await getDocument({
      data,
      cMapUrl: assetUrl('cmaps'),
      cMapPacked: true,
      standardFontDataUrl: assetUrl('standard_fonts'),
      wasmUrl: assetUrl('wasm'),
      iccUrl: assetUrl('iccs'),
    }).promise;
    if (this.destroyed) {
      void doc.loadingTask.destroy();
      throw new Error('Book view was destroyed while opening');
    }
    this.doc = doc;
    this.pageCount = doc.numPages;

    const first = await doc.getPage(1);
    const viewport = first.getViewport({ scale: 1 });
    this.baseSizes = Array.from({ length: this.pageCount }, () => ({
      w: viewport.width,
      h: viewport.height,
    }));
    first.cleanup();

    const anchor = start?.kind === 'pdf' ? { page: start.page, fraction: start.fraction } : null;
    this.opened = true;
    this.relayout(anchor ?? { page: 1, fraction: 0 });
    const ready = this.updateVisible();
    await Promise.all([this.buildToc(doc), ready.get(this.currentPage() - 1)]);
    this.assertNotDestroyed();

    this.emitRelocate();
    const meta = await doc.getMetadata().catch(() => null);
    const info = (meta?.info ?? {}) as Record<string, unknown>;
    return {
      title: cleanText(info['Title']) || file.name,
      author: cleanText(info['Author']) || null,
    };
  }

  goTo(location: Location): Promise<void> {
    if (location.kind !== 'pdf')
      return Promise.reject(new Error('PdfBookView cannot open a CFI location'));
    this.scrollToLocation(location.page, location.fraction);
    return Promise.resolve();
  }

  async goToTocItem(id: string): Promise<void> {
    const target = this.tocTargets.get(id);
    const doc = this.doc;
    if (!target || !doc) return;
    let fraction = 0;
    if (target.top !== null) {
      const page = await doc.getPage(target.pageIndex + 1);
      fraction = fractionFromTop(target.top, page.view);
      // A page on screen shares this proxy; releasing it would break its render.
      if (!this.views.has(target.pageIndex)) page.cleanup();
    }
    if (this.destroyed) return;
    this.scrollToLocation(target.pageIndex + 1, fraction);
  }

  getLocation(): Location | null {
    if (!this.opened) return null;
    const { page, fraction } = this.locate();
    return { kind: 'pdf', page, fraction };
  }

  next(): Promise<void> {
    this.scroller.scrollBy({ top: Math.max(0, this.scroller.clientHeight - 40) });
    return Promise.resolve();
  }

  prev(): Promise<void> {
    this.scroller.scrollBy({ top: -Math.max(0, this.scroller.clientHeight - 40) });
    return Promise.resolve();
  }

  toc(): TocItem[] {
    return this.tocItems;
  }

  async getCover(): Promise<Blob | null> {
    const doc = this.doc;
    if (!doc) return null;
    try {
      const page = await doc.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: COVER_WIDTH / base.width });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      await page.render({ canvas, viewport, background: 'rgb(255,255,255)' }).promise;
      // A page on screen shares this proxy; releasing it would break its render.
      if (!this.views.has(0)) page.cleanup();
      return await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/png');
      });
    } catch (error) {
      console.warn('Could not render the cover', error);
      return null;
    }
  }

  applyAppearance(appearance: Appearance): void {
    this.appearance = appearance;
    const { bg, fg } = appearance.theme;
    this.recolor = appearance.pdf.recolor;
    this.applyZoom(appearance.pdf.zoom);
    this.scroller.style.background = bg;
    const map = recolorMap(bg, fg);
    if (map) {
      for (const key of ['r', 'g', 'b'] as const) {
        const func = this.filterFuncs[key];
        func.setAttribute('slope', String(map[key].slope));
        func.setAttribute('intercept', String(map[key].intercept));
      }
    }
    for (const view of this.views.values()) {
      view.el.style.background = this.pageBackground();
      if (view.canvas) view.canvas.style.filter = this.canvasFilter();
    }
  }

  /** Shows the pages at the zoom the settings ask for; the same value again changes nothing. */
  private applyZoom(zoom: number | null): void {
    if (zoom === this.appliedZoom) return;
    this.appliedZoom = zoom;
    this.zoom = zoom === null ? 'fit-width' : clampZoom(zoom);
    if (!this.opened) return;
    this.relayout(this.locate());
    this.updateVisible();
  }

  private pageBackground(): string {
    return this.recolor ? (this.appearance?.theme.bg ?? '#ffffff') : '#ffffff';
  }

  private canvasFilter(): string {
    return this.recolor ? `url(#${this.filterId})` : '';
  }

  /**
   * Finds `query` page by page, in reading order, and yields each hit as soon as it is found.
   * Stop iterating to cancel. Scanned PDFs have no text, so they have no hits. Not part of
   * `BookView` yet: task 7 lifts it into the shared interface together with the EPUB search.
   */
  async *search(query: string, options: { matchCase: boolean }): AsyncGenerator<PdfSearchHit> {
    const doc = this.doc;
    if (!doc) return;
    for (let index = 0; index < this.pageCount; index++) {
      if (this.destroyed) return;
      const page = await this.pageText(doc, index);
      if (!page) continue;
      for (const match of findMatches(page.text, query, options.matchCase)) {
        const top = topAtOffset(page.spans, match.start);
        yield {
          location: { kind: 'pdf', page: index + 1, fraction: fractionFromTop(top, page.view) },
          excerpt: makeExcerpt(page.text, match),
        };
      }
    }
  }

  /** Text of one page, extracted once and kept. `null` if pdf.js could not read the page. */
  private async pageText(doc: PDFDocumentProxy, index: number): Promise<CachedText | null> {
    const cached = this.texts.get(index);
    if (cached) return cached;
    try {
      const page = await doc.getPage(index + 1);
      const content = await page.getTextContent();
      const built = {
        ...buildPageText(searchItemsFromContent(content.items)),
        view: [...page.view],
      };
      // A page on screen shares this proxy; releasing it would break its render.
      if (!this.views.has(index)) page.cleanup();
      this.texts.set(index, built);
      return built;
    } catch (error) {
      console.warn(`Could not read the text of page ${String(index + 1)}`, error);
      return null;
    }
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
    cancelAnimationFrame(this.frame);
    clearTimeout(this.zoomTimer);
    this.handlers.relocate.clear();
    this.handlers.zoom.clear();
    this.texts.clear();
    this.resizeObserver.disconnect();
    for (const view of [...this.views.values()]) this.dropView(view);
    this.scroller.remove();
    const doc = this.doc;
    this.doc = null;
    if (doc) {
      void doc.loadingTask.destroy().catch(() => undefined);
    }
  }

  private assertNotDestroyed(): void {
    if (this.destroyed) throw new Error('Book view was destroyed while opening');
  }

  // ---- layout ------------------------------------------------------------------------------

  private createFilter(): { svg: SVGSVGElement; funcs: Record<'r' | 'g' | 'b', SVGElement> } {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    const filter = document.createElementNS(SVG_NS, 'filter');
    filter.setAttribute('id', this.filterId);
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    const transfer = document.createElementNS(SVG_NS, 'feComponentTransfer');
    const make = (tag: string): SVGElement => {
      const func = document.createElementNS(SVG_NS, tag);
      func.setAttribute('type', 'linear');
      func.setAttribute('slope', '1');
      func.setAttribute('intercept', '0');
      transfer.append(func);
      return func;
    };
    const funcs = { r: make('feFuncR'), g: make('feFuncG'), b: make('feFuncB') };
    filter.append(transfer);
    svg.append(filter);
    return { svg, funcs };
  }

  private get contentOffset(): number {
    return this.scroller.scrollTop - PAD;
  }

  private locate(): { page: number; fraction: number } {
    return locateOffset(this.slots, this.contentOffset);
  }

  private currentPage(): number {
    return this.locate().page;
  }

  private computeScale(): number {
    const base = this.baseSizes[0]?.w ?? 1;
    const wanted =
      this.zoom === 'fit-width' ? (this.scroller.clientWidth - PAD * 2) / base : this.zoom;
    return Math.min(
      PDF_ZOOM_RANGE.max,
      Math.max(PDF_ZOOM_RANGE.min, Number.isFinite(wanted) && wanted > 0 ? wanted : 1),
    );
  }

  /** Recomputes sizes and keeps `anchor` (a page position) where it is. */
  private relayout(anchor: { page: number; fraction: number }): void {
    if (this.pageCount === 0) return;
    this.scale = this.computeScale();
    this.lastWidth = this.scroller.clientWidth;
    const heights = this.baseSizes.map((s) => s.h * this.scale);
    const layout = layoutPages(heights, PAGE_GAP);
    this.slots = layout.slots;
    const widest = this.baseSizes.reduce((max, s) => Math.max(max, s.w), 0) * this.scale;
    this.sizer.style.height = `${String(layout.total + PAD * 2)}px`;
    this.sizer.style.width = `${String(Math.max(this.scroller.clientWidth, widest + PAD * 2))}px`;
    for (const view of this.views.values()) this.placeView(view);
    this.scroller.scrollTop = offsetOf(this.slots, anchor.page, anchor.fraction) + PAD;
  }

  private placeView(view: PageView): void {
    const slot = this.slots[view.index];
    const size = this.baseSizes[view.index];
    if (!slot || !size) return;
    const width = size.w * this.scale;
    const left = Math.max(PAD, (this.sizer.clientWidth - width) / 2);
    Object.assign(view.el.style, {
      top: `${String(slot.top + PAD)}px`,
      left: `${String(left)}px`,
      width: `${String(width)}px`,
      height: `${String(slot.height)}px`,
    });
    view.el.style.setProperty('--total-scale-factor', String(this.scale));
    view.el.style.setProperty('--scale-round-x', '1px');
    view.el.style.setProperty('--scale-round-y', '1px');
  }

  private scrollToLocation(page: number, fraction: number): void {
    this.scroller.scrollTop = offsetOf(this.slots, page, fraction) + PAD;
    this.afterScroll();
  }

  // ---- pages -------------------------------------------------------------------------------

  /** Creates, renders and drops page views to match the viewport. Resolves per page when drawn. */
  private updateVisible(): Map<number, Promise<void>> {
    const drawn = new Map<number, Promise<void>>();
    if (this.destroyed || !this.doc) return drawn;
    const top = this.contentOffset;
    const range = visibleRange(this.slots, top, top + this.scroller.clientHeight, OVERSCAN);
    if (!range) return drawn;
    const [first, last] = range;

    for (const view of [...this.views.values()]) {
      if (view.index < first - KEEP_PAGES || view.index > last + KEEP_PAGES) this.dropView(view);
    }
    for (let index = first; index <= last; index++) {
      let view = this.views.get(index);
      if (!view) {
        view = this.createView(index);
        this.views.set(index, view);
      }
      if (view.drawnScale !== this.scale && view.pendingScale !== this.scale) {
        drawn.set(index, this.renderView(view));
      }
    }
    return drawn;
  }

  private createView(index: number): PageView {
    const el = document.createElement('div');
    el.className = 'pdf-page';
    el.style.position = 'absolute';
    el.style.overflow = 'hidden';
    el.style.background = this.pageBackground();
    el.dataset['page'] = String(index + 1);
    this.sizer.append(el);
    const view: PageView = {
      index,
      el,
      canvas: null,
      textEl: null,
      page: null,
      task: null,
      drawnScale: 0,
      pendingScale: 0,
      token: 0,
    };
    this.placeView(view);
    return view;
  }

  private dropView(view: PageView): void {
    view.token++;
    view.task?.cancel();
    view.task = null;
    view.page?.cleanup();
    view.el.remove();
    this.views.delete(view.index);
  }

  private async renderView(view: PageView): Promise<void> {
    const doc = this.doc;
    if (!doc) return;
    const token = ++view.token;
    const scale = this.scale;
    view.pendingScale = scale;
    const stale = (): boolean => this.destroyed || view.token !== token || this.scale !== scale;
    try {
      view.task?.cancel();
      view.page ??= await doc.getPage(view.index + 1);
      if (stale()) return;
      const page = view.page;
      const viewport = page.getViewport({ scale });
      this.learnPageSize(view.index, viewport.width / scale, viewport.height / scale);
      if (stale()) return;

      const output = Math.min(
        window.devicePixelRatio || 1,
        MAX_CANVAS_SIDE / Math.max(viewport.width, viewport.height),
      );
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width * output));
      canvas.height = Math.max(1, Math.floor(viewport.height * output));
      canvas.style.width = `${String(viewport.width)}px`;
      canvas.style.height = `${String(viewport.height)}px`;
      canvas.style.display = 'block';
      canvas.style.filter = this.canvasFilter();

      const task = page.render({
        canvas,
        viewport,
        background: 'rgb(255,255,255)',
        ...(output === 1 ? {} : { transform: [output, 0, 0, output, 0, 0] }),
      });
      view.task = task;
      await task.promise;
      if (stale()) return;

      const textEl = document.createElement('div');
      textEl.className = 'textLayer';
      view.el.replaceChildren(canvas, textEl);
      view.canvas = canvas;
      view.textEl = textEl;
      view.drawnScale = scale;
      const textLayer = new TextLayer({
        textContentSource: page.streamTextContent(),
        container: textEl,
        viewport,
      });
      await textLayer.render();
    } catch (error) {
      if (isCancel(error)) return;
      console.warn(`Could not render page ${String(view.index + 1)}`, error);
      // Do not retry in a loop; a later zoom or scroll back will try again.
      if (!stale()) view.drawnScale = scale;
    } finally {
      if (view.token === token) view.pendingScale = 0;
    }
  }

  /** The first page's size was a guess for all pages; fix the layout when a page differs. */
  private learnPageSize(index: number, w: number, h: number): void {
    const known = this.baseSizes[index];
    if (!known || (Math.abs(known.w - w) < 0.5 && Math.abs(known.h - h) < 0.5)) return;
    const anchor = this.locate();
    this.baseSizes[index] = { w, h };
    this.relayout(anchor);
  }

  // ---- contents ----------------------------------------------------------------------------

  private async resolveDest(
    doc: PDFDocumentProxy,
    dest: string | unknown[] | null,
  ): Promise<TocTarget | null> {
    try {
      const explicit = typeof dest === 'string' ? await doc.getDestination(dest) : dest;
      if (!Array.isArray(explicit) || explicit.length === 0) return null;
      const target: unknown = explicit[0];
      let pageIndex: number;
      if (typeof target === 'number') pageIndex = target;
      else if (typeof target === 'object' && target !== null)
        pageIndex = await doc.getPageIndex(target as RefArg);
      else return null;
      if (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= this.pageCount) return null;
      return { pageIndex, top: destTopY(explicit) };
    } catch {
      return null;
    }
  }

  private async buildToc(doc: PDFDocumentProxy): Promise<void> {
    let outline: OutlineNode[] | null = null;
    try {
      outline = await doc.getOutline();
    } catch (error) {
      console.warn('Could not read the PDF outline', error);
    }

    if (!outline || outline.length === 0) {
      const generated = buildPageToc(this.pageCount);
      this.tocItems = generated.items;
      this.tocEntries = [...generated.pageOf].map(([id, page]) => ({ id, page }));
      this.tocTargets = new Map(
        [...generated.pageOf].map(([id, page]) => [id, { pageIndex: page - 1, top: null }]),
      );
      return;
    }

    // Flatten in contents order first: ids follow that order, and destinations resolve concurrently.
    const flat: OutlineNode[] = [];
    const collect = (nodes: readonly OutlineNode[]): void => {
      for (const node of nodes) {
        flat.push(node);
        collect(node.items);
      }
    };
    collect(outline);
    const resolved = await Promise.all(flat.map((node) => this.resolveDest(doc, node.dest)));

    let cursor = 0;
    const entries: { id: string; page: number }[] = [];
    const targets = new Map<string, TocTarget>();
    const build = (nodes: readonly OutlineNode[]): TocItem[] =>
      nodes.map((node) => {
        const position = cursor++;
        const id = String(position);
        const target = resolved[position] ?? null;
        if (target) {
          entries.push({ id, page: target.pageIndex + 1 });
          targets.set(id, target);
        }
        return { id, label: cleanText(node.title), subitems: build(node.items) };
      });
    this.tocItems = build(outline);
    this.tocEntries = entries;
    this.tocTargets = targets;
  }

  // ---- events ------------------------------------------------------------------------------

  private readonly onScroll = (): void => {
    if (this.frame !== 0) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.afterScroll();
    });
  };

  private afterScroll(): void {
    if (this.destroyed || !this.opened) return;
    this.updateVisible();
    this.emitRelocate();
  }

  private onResize(): void {
    if (this.destroyed || !this.opened) return;
    const widthChanged = Math.abs(this.scroller.clientWidth - this.lastWidth) >= 1;
    // A height-only change (find bar, status bar) must not move the text.
    if (widthChanged && this.zoom === 'fit-width') this.relayout(this.locate());
    this.updateVisible();
  }

  private readonly onWheel = (e: WheelEvent): void => {
    if (!e.ctrlKey || !this.opened) return;
    e.preventDefault();
    const zoom = clampZoom(this.scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
    this.zoom = zoom;
    this.appliedZoom = zoom;
    this.relayout(this.locate());
    this.updateVisible();
    // Saving on every wheel tick would hammer the disk; report once the wheel is still.
    clearTimeout(this.zoomTimer);
    this.zoomTimer = setTimeout(() => {
      for (const handler of this.handlers.zoom) handler({ zoom });
    }, ZOOM_REPORT_MS);
  };

  private emitRelocate(): void {
    const { page, fraction } = this.locate();
    const atEnd =
      this.scroller.scrollTop + this.scroller.clientHeight >= this.scroller.scrollHeight - 2;
    const event: RelocateEvent = {
      location: { kind: 'pdf', page, fraction },
      fraction: atEnd ? 1 : documentFraction(page, fraction, this.pageCount),
      tocItemId: currentTocId(this.tocEntries, page),
    };
    for (const handler of this.handlers.relocate) handler(event);
  }
}
