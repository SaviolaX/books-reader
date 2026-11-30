import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { resolveAppearance } from '@shared/pure/appearance';
import { computeBookId } from '@shared/pure/book-id';
import { getSupportedExtension } from '@shared/pure/formats';
import {
  emptyHistory,
  goBack,
  goForward,
  remember,
  settle,
  type HistoryStep,
  type NavHistory,
} from '@shared/pure/history';
import { findTocItem } from '@shared/pure/toc';
import type { BookData, Location, Settings, TocItem } from '@shared/types';
import { EngineError, createBookView } from '@renderer/engine/registry';
import type { BookInfo, BookView } from '@renderer/engine/BookView';
import { AppearancePanel } from '../appearance/AppearancePanel';
import { TocPanel } from '../contents/TocPanel';
import { SearchBar } from '../search/SearchBar';
import { loadBookData, saveBookData } from './book-storage';
import { loadSettings, saveSettings } from './settings-storage';

const SAVE_DELAY_MS = 1000;

type Status =
  { kind: 'loading' } | { kind: 'ready'; info: BookInfo } | { kind: 'error'; message: string };

function messageOf(e: unknown): string {
  if (e instanceof EngineError) return e.message;
  return 'This book could not be opened.';
}

interface Props {
  file: File;
  onClose: () => void;
}

export function Reader({ file, onClose }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<BookView | null>(null);
  const [status, setStatus] = useState<Status>({ kind: 'loading' });
  const [toc, setToc] = useState<TocItem[]>([]);
  const [fraction, setFraction] = useState(0);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const settingsRef = useRef<Settings | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [nav, setNav] = useState<NavHistory>(emptyHistory());
  const navRef = useRef<NavHistory>(emptyHistory());
  const locationRef = useRef<Location | null>(null);
  // True while a jump (contents click, ...) is in flight: its first relocate decides "same spot".
  const jumpingRef = useRef(false);
  const [view, setView] = useState<BookView | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [findToken, setFindToken] = useState(0);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    // Mutated from async callbacks, so kept in one object (plain `let`s get narrowed wrongly).
    const session: {
      cancelled: boolean;
      view: BookView | null;
      timer: ReturnType<typeof setTimeout> | undefined;
      pending: Location | null;
      // Positions are only saved once the book is displayed, so a half-finished layout never
      // overwrites the stored position.
      saving: boolean;
      // Identity and stored data of this book; set once the file has been hashed and loaded.
      book: { id: string; data: BookData } | null;
    } = {
      cancelled: false,
      view: null,
      timer: undefined,
      pending: null,
      saving: false,
      book: null,
    };

    // A function call, so TypeScript does not assume the flag is unchanged across `await`.
    const isCancelled = (): boolean => session.cancelled;

    const flush = (): void => {
      clearTimeout(session.timer);
      const { book, pending } = session;
      session.pending = null;
      if (!book || !pending) return;
      book.data = { ...book.data, position: pending };
      void saveBookData(book.id, book.data);
    };

    void (async () => {
      try {
        const view = await createBookView(file, host);
        if (isCancelled()) {
          view.destroy();
          return;
        }
        session.view = view;
        viewRef.current = view;
        // Ctrl+F pressed inside a book page arrives here; Ctrl+F in the window is handled below.
        view.on('find', () => {
          setSearchOpen(true);
          setFindToken((t) => t + 1);
        });
        const settings = await loadSettings();
        if (isCancelled()) return;
        view.applyAppearance(resolveAppearance(settings));
        settingsRef.current = settings;
        setSettings(settings);
        view.on('zoom', ({ zoom }) => {
          const current = settingsRef.current;
          if (current === null) return;
          const next: Settings = { ...current, pdf: { ...current.pdf, zoom } };
          settingsRef.current = next;
          setSettings(next);
          void saveSettings(next);
        });
        const id = await computeBookId(await file.arrayBuffer());
        const data = await loadBookData(id);
        if (isCancelled()) return;
        session.book = { id, data };
        view.on('relocate', (e) => {
          locationRef.current = e.location;
          if (jumpingRef.current) {
            jumpingRef.current = false;
            navRef.current = settle(navRef.current, e.location);
            setNav(navRef.current);
          }
          setFraction(e.fraction);
          setCurrentId(e.tocItemId);
          if (!session.saving) return;
          session.pending = e.location;
          clearTimeout(session.timer);
          session.timer = setTimeout(flush, SAVE_DELAY_MS);
        });
        const info = await view.open(file, data.position);
        if (isCancelled()) return;
        setToc(view.toc());
        session.saving = true;
        setView(view);
        setStatus({ kind: 'ready', info });
      } catch (e) {
        if (!isCancelled()) setStatus({ kind: 'error', message: messageOf(e) });
      }
    })();

    window.addEventListener('beforeunload', flush);
    return () => {
      session.cancelled = true;
      window.removeEventListener('beforeunload', flush);
      flush();
      viewRef.current = null;
      setView(null);
      session.view?.destroy();
    };
  }, [file]);

  // Ctrl+F in the app window (the layout-independent key code, so it also works on Cyrillic).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.code === 'KeyF') {
        e.preventDefault();
        setSearchOpen(true);
        setFindToken((t) => t + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  /** One search session adds one Back entry: only its first hit is a remembered jump. */
  async function showHit(location: Location, first: boolean): Promise<void> {
    if (first) await jumpTo((v) => v.goTo(location));
    else await viewRef.current?.goTo(location);
  }

  const commitNav = (next: NavHistory): void => {
    navRef.current = next;
    setNav(next);
  };

  /** Any jump that should be undoable: remember where we are, then go. */
  async function jumpTo(go: (view: BookView) => Promise<void>): Promise<void> {
    const view = viewRef.current;
    if (!view) return;
    commitNav(remember(navRef.current, locationRef.current));
    jumpingRef.current = true;
    try {
      await go(view);
    } finally {
      jumpingRef.current = false;
    }
  }

  async function travel(direction: 'back' | 'forward'): Promise<void> {
    const view = viewRef.current;
    const current = locationRef.current;
    if (!view || current === null) return;
    const step: HistoryStep | null = (direction === 'back' ? goBack : goForward)(
      navRef.current,
      current,
    );
    if (step === null) return;
    commitNav(step.history);
    await view.goTo(step.target);
  }

  // Live preview: restyle the open book at once, then store the settings.
  const changeSettings = (next: Settings): void => {
    settingsRef.current = next;
    setSettings(next);
    viewRef.current?.applyAppearance(resolveAppearance(next));
    void saveSettings(next);
  };

  const theme = settings === null ? null : resolveAppearance(settings).theme;
  const chromeStyle =
    theme === null ? undefined : ({ '--ebr-bg': theme.bg, '--ebr-fg': theme.fg } as CSSProperties);

  const section = currentId === null ? null : (findTocItem(toc, currentId)?.label.trim() ?? null);

  return (
    <div className="reader" style={chromeStyle}>
      <header className="reader-bar">
        <button type="button" onClick={onClose}>
          ← Library
        </button>
        <button
          type="button"
          aria-label="Back"
          title="Back to the previous position"
          disabled={nav.back.length === 0}
          onClick={() => {
            void travel('back');
          }}
        >
          ◀
        </button>
        <button
          type="button"
          aria-label="Forward"
          title="Forward"
          disabled={nav.forward.length === 0}
          onClick={() => {
            void travel('forward');
          }}
        >
          ▶
        </button>
        <span className="reader-title">
          {status.kind === 'ready' ? status.info.title : file.name}
        </span>
        <button
          type="button"
          className="reader-settings-toggle"
          aria-expanded={panelOpen}
          disabled={settings === null}
          onClick={() => {
            setPanelOpen((open) => !open);
          }}
        >
          Aa
        </button>
      </header>

      {panelOpen && settings !== null && (
        <AppearancePanel
          settings={settings}
          showPdf={getSupportedExtension(file.name) === '.pdf'}
          onChange={changeSettings}
          onClose={() => {
            setPanelOpen(false);
          }}
        />
      )}

      {status.kind === 'error' ? (
        <div className="reader-error" role="alert">
          <p>{status.message}</p>
        </div>
      ) : (
        <div className="reader-body">
          <aside className="reader-toc">
            <TocPanel
              items={toc}
              currentId={currentId}
              onSelect={(id) => {
                void jumpTo((view) => view.goToTocItem(id));
              }}
            />
          </aside>
          <div className="reader-view" ref={hostRef} />
        </div>
      )}

      {searchOpen && view !== null && (
        <SearchBar
          view={view}
          focusToken={findToken}
          onHit={showHit}
          onClose={() => {
            setSearchOpen(false);
          }}
        />
      )}

      <footer className="reader-status">
        <span>{section ?? ''}</span>
        <span>{status.kind === 'ready' ? `${String(Math.round(fraction * 100))}%` : ''}</span>
      </footer>
    </div>
  );
}
