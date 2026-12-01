import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IPC, type EbrApi } from '@shared/ipc';
import type { NoteChange } from '@shared/pure/note-window';

// Small typed API only. `ipcRenderer` itself is never exposed.
const api: EbrApi = {
  openBookDialog: () => ipcRenderer.invoke(IPC.openBookDialog),
  loadBookData: (id) => ipcRenderer.invoke(IPC.loadBookData, id),
  saveBookData: (id, data) => ipcRenderer.invoke(IPC.saveBookData, id, data),
  loadSettings: () => ipcRenderer.invoke(IPC.loadSettings),
  saveSettings: (settings) => ipcRenderer.invoke(IPC.saveSettings, settings),
  openNoteWindow: (init) => ipcRenderer.invoke(IPC.openNoteWindow, init),
  getNoteWindowInit: () => ipcRenderer.invoke(IPC.noteWindowInit),
  saveNoteText: (text) => {
    ipcRenderer.send(IPC.noteWindowSave, text);
  },
  closeNoteWindow: () => {
    ipcRenderer.send(IPC.closeNoteWindow);
  },
  onNoteChanged: (handler) => {
    // Sent by our own main process (ipc/notes.ts), never by a page.
    const listener = (_event: IpcRendererEvent, change: unknown): void => {
      handler(change as NoteChange);
    };
    ipcRenderer.on(IPC.noteChanged, listener);
    return () => {
      ipcRenderer.removeListener(IPC.noteChanged, listener);
    };
  },
  setMenuState: (state) => {
    ipcRenderer.send(IPC.setMenuState, state);
  },
  onMenuCommand: (handler) => {
    // The command comes from our own main process (menu.ts), never from a page.
    const listener = (_event: IpcRendererEvent, command: unknown): void => {
      handler(command as Parameters<typeof handler>[0]);
    };
    ipcRenderer.on(IPC.menuCommand, listener);
    return () => {
      ipcRenderer.removeListener(IPC.menuCommand, listener);
    };
  },
};

contextBridge.exposeInMainWorld('ebr', api);
