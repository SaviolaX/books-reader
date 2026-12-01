import type { MenuCommand, MenuState } from './pure/menu';
import type { NoteChange, NoteWindowInit } from './pure/note-window';
import type { BookData, OpenedBook, Result, Settings } from './types';

/** Single source of truth for IPC channel names and payload types. */
export const IPC = {
  openBookDialog: 'books:open-dialog',
  loadBookData: 'storage:load-book-data',
  saveBookData: 'storage:save-book-data',
  loadSettings: 'storage:load-settings',
  saveSettings: 'storage:save-settings',
  setMenuState: 'menu:set-state',
  menuCommand: 'menu:command',
  openNoteWindow: 'notes:open-window',
  noteWindowInit: 'notes:window-init',
  noteWindowSave: 'notes:window-save',
  closeNoteWindow: 'notes:close-window',
  noteChanged: 'notes:changed',
} as const;

/** The only API the preload script exposes to the renderer (as `window.ebr`). */
export interface EbrApi {
  /** Shows the native open dialog. Resolves with `data: null` when the user cancels. */
  openBookDialog(): Promise<Result<OpenedBook | null>>;
  /** Stored data of a book; empty data if there is none. `id` is the content hash. */
  loadBookData(id: string): Promise<Result<BookData>>;
  saveBookData(id: string, data: BookData): Promise<Result<null>>;
  loadSettings(): Promise<Result<Settings>>;
  saveSettings(settings: Settings): Promise<Result<null>>;
  /** Tells main what the Bookmarks and Notes menus should list. */
  setMenuState(state: MenuState): void;
  /** A click on one of those menu items. Returns a function that stops listening. */
  onMenuCommand(handler: (command: MenuCommand) => void): () => void;
  /** Opens (or focuses) the note editor window for one contents entry. */
  openNoteWindow(init: NoteWindowInit): Promise<Result<null>>;
  /** Note window only: what to show. */
  getNoteWindowInit(): Promise<Result<NoteWindowInit>>;
  /** Note window only: the current text (the reader stores it). */
  saveNoteText(text: string): void;
  /** Closes this reader's note window, if any. */
  closeNoteWindow(): void;
  /** Reader only: an edit made in the note window. */
  onNoteChanged(handler: (change: NoteChange) => void): () => void;
}
