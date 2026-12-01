import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { resolveAppearance } from '@shared/pure/appearance';
import { computeBookId } from '@shared/pure/book-id';
import {
  addBookmark,
  defaultBookmarkLabel,
  removeBookmark,
  type AddFailure,
} from '@shared/pure/bookmarks';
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
import { emptyMenuState, type MenuCommand } from '@shared/pure/menu';
import { getNote, orderNotes, removeNote, upsertNote, type NoteFailure } from '@shared/pure/notes';
import type { BookData, Bookmark, Location, Note, Settings, TocItem } from '@shared/types';
import { EngineError, createBookView } from '@renderer/engine/registry';
import type { BookInfo, BookView } from '@renderer/engine/BookView';
import { AppearancePanel } from '../appearance/AppearancePanel';
import { copyNotesMarkdown, saveNotesFile } from '../notes/export';
import { TocPanel } from '../contents/TocPanel';
import { SearchBar } from '../search/SearchBar';
import { loadBookData, saveBookData } from './book-storage';
import { loadSettings, saveSettings } from './settings-storage';

const SAVE_DELAY_MS = 1000;

const NOTE_MESSAGES: Record<NoteFailure, string> = {
  TOO_MANY: 'Too many notes. Delete one first.',
  INVALID: 'This section cannot hold a note.',
};

const BOOKMARK_MESSAGES: Record<AddFailure, string> = {
  EXISTS: 'There is already a bookmark here.',
  TOO_MANY: 'Too many bookmarks. Delete one first.',
};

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
  // Same object as `session.book` inside the effect, so position saves and bookmark saves agree.
  const bookRef = useRef<{ id: string; data: BookData } | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  // A short message for the status bar.
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [notes, setNotes] = useState<Note[]>([]);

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
        bookRef.current = session.book;
        setBookmarks(data.bookmarks);
        setNotes(data.notes);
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
      bookRef.current = null;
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

  /** Bookmarks are saved at once (the position is debounced). */
  const commitBookmarks = (next: Bookmark[]): void => {
    const book = bookRef.current;
    if (!book) return;
    book.data = { ...book.data, bookmarks: next };
    setBookmarks(next);
    void saveBookData(book.id, book.data);
  };

  /** Returns a message to show when nothing was added, otherwise `null`. */
  function addBookmarkHere(): string | null {
    const book = bookRef.current;
    const location = locationRef.current;
    if (!book || location === null) return 'Nothing to bookmark yet.';
    const result = addBookmark(book.data.bookmarks, {
      id: crypto.randomUUID(),
      location,
      label: defaultBookmarkLabel(location, section, fraction),
      now: Date.now(),
    });
    if (!result.ok) return BOOKMARK_MESSAGES[result.reason];
    commitBookmarks(result.bookmarks);
    return null;
  }

  const noteIds = new Set(notes.map((n) => n.tocId));

  /** Notes are saved at once, like bookmarks. */
  const commitNotes = (next: Note[]): void => {
    const book = bookRef.current;
    if (!book) return;
    book.data = { ...book.data, notes: next };
    setNotes(next);
    void saveBookData(book.id, book.data);
  };

  /** Saves the note of one contents entry (blank text deletes it); returns a message on failure. */
  function saveNote(tocId: string, label: string, text: string): string | null {
    const book = bookRef.current;
    if (!book) return 'Nothing to save yet.';
    const result = upsertNote(book.data.notes, { tocId, label, text, now: Date.now() });
    if (!result.ok) return NOTE_MESSAGES[result.reason];
    commitNotes(result.notes);
    return null;
  }

  function deleteNote(tocId: string): void {
    const book = bookRef.current;
    if (book) commitNotes(removeNote(book.data.notes, tocId));
  }

  function openNote(tocId: string): void {
    void jumpTo((v) => v.goToTocItem(tocId));
  }

  function flash(message: string): void {
    setNotice(message);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => {
      setNotice(null);
    }, 3000);
  }

  const bookTitle = status.kind === 'ready' ? status.info.title : file.name;

  function editNoteHere(): void {
    if (currentId === null) {
      flash('No contents entry here, so there is nowhere to attach a note.');
      return;
    }
    void window.ebr
      .openNoteWindow({
        tocId: currentId,
        label: section ?? '',
        text: getNote(notes, currentId)?.text ?? '',
        bookTitle,
      })
      .then((result) => {
        if (!result.ok) flash(result.message);
      });
  }

  function handleMenuCommand(command: MenuCommand): void {
    switch (command.kind) {
      case 'add-bookmark':
        flash(addBookmarkHere() ?? 'Bookmark added.');
        break;
      case 'open-bookmark':
        openBookmark(command.id);
        break;
      case 'delete-bookmark':
        deleteBookmark(command.id);
        break;
      case 'edit-note':
        editNoteHere();
        break;
      case 'open-note':
        openNote(command.id);
        break;
      case 'delete-note':
        if (window.confirm('Delete this note?')) deleteNote(command.id);
        break;
      case 'copy-notes':
        void copyNotesMarkdown(bookTitle, toc, notes).then((ok) => {
          flash(ok ? 'Notes copied as Markdown.' : 'Could not copy.');
        });
        break;
      case 'save-notes':
        saveNotesFile(bookTitle, toc, notes);
        break;
    }
  }

  // The menu always calls the latest handler (it reads the current notes, section, ...).
  const menuHandlerRef = useRef<(command: MenuCommand) => void>(() => undefined);
  useEffect(() => {
    menuHandlerRef.current = handleMenuCommand;
  });
  useEffect(
    () =>
      window.ebr.onMenuCommand((command) => {
        menuHandlerRef.current(command);
      }),
    [],
  );

  // Edits made in the note window arrive here and are stored like any note.
  const noteChangedRef = useRef<(change: { tocId: string; text: string }) => void>(() => undefined);
  useEffect(() => {
    noteChangedRef.current = (change) => {
      const label = findTocItem(toc, change.tocId)?.label.trim() ?? '';
      const problem = saveNote(change.tocId, label, change.text);
      if (problem !== null) flash(problem);
    };
  });
  useEffect(
    () =>
      window.ebr.onNoteChanged((change) => {
        noteChangedRef.current(change);
      }),
    [],
  );

  // Keep the native Bookmarks and Notes menus in step with this book.
  useEffect(() => {
    window.ebr.setMenuState({
      bookOpen: view !== null,
      bookmarks: bookmarks.map((b) => ({ id: b.id, label: b.label })),
      notes: orderNotes(toc, notes).map((row) => ({ id: row.note.tocId, label: row.label })),
    });
  }, [view, bookmarks, toc, notes]);

  // Leaving the reader empties those menus again.
  useEffect(
    () => () => {
      window.ebr.setMenuState(emptyMenuState());
      window.ebr.closeNoteWindow();
      clearTimeout(noticeTimer.current);
    },
    [],
  );

  function deleteBookmark(id: string): void {
    const book = bookRef.current;
    if (book) commitBookmarks(removeBookmark(book.data.bookmarks, id));
  }

  function openBookmark(id: string): void {
    const bookmark = bookmarks.find((b) => b.id === id);
    if (bookmark) void jumpTo((v) => v.goTo(bookmark.location));
  }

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
              markedIds={noteIds}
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
        <span className="reader-notice" role="status">
          {notice ?? ''}
        </span>
        <span>{status.kind === 'ready' ? `${String(Math.round(fraction * 100))}%` : ''}</span>
      </footer>
    </div>
  );
}
