import { ipcMain } from 'electron';
import { IPC } from '@shared/ipc';
import { parseMenuState } from '@shared/pure/menu';
import { installAppMenu } from '../menu';
import { isTrustedSenderUrl, type TrustedRenderer } from './sender';

/** Thin handler: ignore untrusted senders, validate the payload, rebuild the menu. */
export function registerMenu(trusted: TrustedRenderer): void {
  const menu = installAppMenu();
  ipcMain.on(IPC.setMenuState, (event, raw: unknown) => {
    const url = event.senderFrame?.url;
    if (url === undefined || !isTrustedSenderUrl(url, trusted)) return;
    menu.update(parseMenuState(raw));
  });
}
