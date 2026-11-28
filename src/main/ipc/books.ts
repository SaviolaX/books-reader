import { BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { IPC } from '@shared/ipc';
import { fail, ok } from '@shared/pure/result';
import type { OpenedBook, Result } from '@shared/types';
import { readBookFile } from '../services/book-file';
import { isTrustedSenderUrl, type TrustedRenderer } from './sender';

export function senderIsTrusted(event: IpcMainInvokeEvent, trusted: TrustedRenderer): boolean {
  const url = event.senderFrame?.url;
  return url !== undefined && isTrustedSenderUrl(url, trusted);
}

export function registerBookHandlers(trusted: TrustedRenderer): void {
  // Thin handler: check the sender, show the dialog, delegate to the service.
  ipcMain.handle(IPC.openBookDialog, async (event): Promise<Result<OpenedBook | null>> => {
    if (!senderIsTrusted(event, trusted)) {
      return fail('INVALID_REQUEST', 'Request rejected.');
    }

    const win = BrowserWindow.fromWebContents(event.sender);
    const options = {
      title: 'Open book',
      properties: ['openFile' as const],
      // `fb2.zip` cannot be expressed as a Windows filter extension; `zip` is validated afterwards.
      filters: [
        { name: 'Books', extensions: ['epub', 'fb2', 'fbz', 'zip', 'pdf'] },
        { name: 'All files', extensions: ['*'] },
      ],
    };
    const picked = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);

    const first = picked.filePaths[0];
    if (picked.canceled || first === undefined) return ok(null);

    return readBookFile(first);
  });
}
