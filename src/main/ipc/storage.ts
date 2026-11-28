import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import { IPC } from '@shared/ipc';
import { fail } from '@shared/pure/result';
import type { Result } from '@shared/types';
import type { Storage } from '../services/storage';
import { senderIsTrusted } from './books';
import type { TrustedRenderer } from './sender';

/** Thin wrapper: reject untrusted senders, otherwise call the service. */
function guarded<A extends unknown[], R>(
  trusted: TrustedRenderer,
  run: (...args: A) => Promise<Result<R>>,
) {
  return (event: IpcMainInvokeEvent, ...args: A): Promise<Result<R>> =>
    senderIsTrusted(event, trusted)
      ? run(...args)
      : Promise.resolve(fail('INVALID_REQUEST', 'Request rejected.'));
}

export function registerStorageHandlers(trusted: TrustedRenderer, storage: Storage): void {
  ipcMain.handle(
    IPC.loadBookData,
    guarded(trusted, (id: unknown) => storage.loadBookData(id)),
  );
  ipcMain.handle(
    IPC.saveBookData,
    guarded(trusted, (id: unknown, data: unknown) => storage.saveBookData(id, data)),
  );
  ipcMain.handle(
    IPC.loadSettings,
    guarded(trusted, () => storage.loadSettings()),
  );
  ipcMain.handle(
    IPC.saveSettings,
    guarded(trusted, (settings: unknown) => storage.saveSettings(settings)),
  );
}
