import { BrowserWindow, ipcMain, type WebContents } from 'electron';
import { IPC } from '@shared/ipc';
import {
  parseNoteText,
  parseNoteWindowInit,
  type NoteChange,
  type NoteWindowInit,
} from '@shared/pure/note-window';
import { fail, ok } from '@shared/pure/result';
import type { Result } from '@shared/types';
import { createNoteWindow } from '../windows/note-window';
import { senderIsTrusted } from './books';
import type { TrustedRenderer } from './sender';

interface Session {
  /** The reader that asked for the editor; edits go back to it. */
  owner: WebContents;
  init: NoteWindowInit;
  contents: WebContents;
}

/** Thin handlers: check the sender, validate, and pass text between reader and note window. */
export function registerNoteWindows(trusted: TrustedRenderer): void {
  // Key: webContents id of the note window.
  const sessions = new Map<number, Session>();
  // Reader webContents id -> note window webContents id (one editor per reader).
  const byOwner = new Map<number, number>();

  ipcMain.handle(IPC.openNoteWindow, (event, raw: unknown): Result<null> => {
    if (!senderIsTrusted(event, trusted) || sessions.has(event.sender.id)) {
      return fail('INVALID_REQUEST', 'Request rejected.');
    }
    const init = parseNoteWindowInit(raw);
    if (init === null || BrowserWindow.fromWebContents(event.sender) === null) {
      return fail('INVALID_REQUEST', 'Invalid request.');
    }

    const ownerId = event.sender.id;
    const existingId = byOwner.get(ownerId);
    const existing = existingId === undefined ? undefined : sessions.get(existingId);
    const existingWindow =
      existing === undefined ? null : BrowserWindow.fromWebContents(existing.contents);
    if (existing !== undefined && existingWindow !== null && !existingWindow.isDestroyed()) {
      if (existing.init.tocId === init.tocId) {
        existingWindow.focus();
        return ok(null);
      }
      // Closing makes the old editor send its last text first.
      existingWindow.close();
    }

    const contents = createNoteWindow(event.sender, trusted.devUrl, trusted.indexPath);
    const id = contents.id;
    sessions.set(id, { owner: event.sender, init, contents });
    byOwner.set(ownerId, id);
    contents.once('destroyed', () => {
      sessions.delete(id);
      if (byOwner.get(ownerId) === id) byOwner.delete(ownerId);
    });
    return ok(null);
  });

  ipcMain.handle(IPC.noteWindowInit, (event): Result<NoteWindowInit> => {
    const session = sessions.get(event.sender.id);
    if (!session || !senderIsTrusted(event, trusted)) {
      return fail('INVALID_REQUEST', 'Request rejected.');
    }
    return ok(session.init);
  });

  ipcMain.on(IPC.noteWindowSave, (event, raw: unknown) => {
    const session = sessions.get(event.sender.id);
    if (!session || !senderIsTrusted(event, trusted)) return;
    const text = parseNoteText(raw);
    if (text === null || session.owner.isDestroyed()) return;
    const change: NoteChange = { tocId: session.init.tocId, text };
    session.owner.send(IPC.noteChanged, change);
  });

  // The reader leaves the book: its editor must not stay open.
  ipcMain.on(IPC.closeNoteWindow, (event) => {
    if (!senderIsTrusted(event, trusted)) return;
    const id = byOwner.get(event.sender.id);
    const session = id === undefined ? undefined : sessions.get(id);
    const win = session === undefined ? null : BrowserWindow.fromWebContents(session.contents);
    if (win !== null && !win.isDestroyed()) win.close();
  });
}
