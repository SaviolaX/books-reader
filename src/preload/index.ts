import { contextBridge, ipcRenderer } from 'electron';
import { IPC, type EbrApi } from '@shared/ipc';

// Small typed API only. `ipcRenderer` itself is never exposed.
const api: EbrApi = {
  openBookDialog: () => ipcRenderer.invoke(IPC.openBookDialog),
};

contextBridge.exposeInMainWorld('ebr', api);
