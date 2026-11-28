import { contextBridge, ipcRenderer } from 'electron';
import { IPC, type EbrApi } from '@shared/ipc';

// Small typed API only. `ipcRenderer` itself is never exposed.
const api: EbrApi = {
  openBookDialog: () => ipcRenderer.invoke(IPC.openBookDialog),
  loadBookData: (id) => ipcRenderer.invoke(IPC.loadBookData, id),
  saveBookData: (id, data) => ipcRenderer.invoke(IPC.saveBookData, id, data),
  loadSettings: () => ipcRenderer.invoke(IPC.loadSettings),
  saveSettings: (settings) => ipcRenderer.invoke(IPC.saveSettings, settings),
};

contextBridge.exposeInMainWorld('ebr', api);
