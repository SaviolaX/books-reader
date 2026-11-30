import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IPC, type EbrApi } from '@shared/ipc';

// Small typed API only. `ipcRenderer` itself is never exposed.
const api: EbrApi = {
  openBookDialog: () => ipcRenderer.invoke(IPC.openBookDialog),
  loadBookData: (id) => ipcRenderer.invoke(IPC.loadBookData, id),
  saveBookData: (id, data) => ipcRenderer.invoke(IPC.saveBookData, id, data),
  loadSettings: () => ipcRenderer.invoke(IPC.loadSettings),
  saveSettings: (settings) => ipcRenderer.invoke(IPC.saveSettings, settings),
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
