import { join } from 'node:path';
import { BrowserWindow, type WebContents } from 'electron';
import { NOTE_WINDOW_HASH } from '@shared/pure/note-window';

/** The note editor: the normal renderer page with `#note`, a child of the reader window. */
export function createNoteWindow(
  owner: WebContents,
  devUrl: string | undefined,
  indexPath: string,
): WebContents {
  const parent = BrowserWindow.fromWebContents(owner);
  if (parent === null) throw new Error('The reader window has already closed.');

  const win = new BrowserWindow({
    width: 560,
    height: 520,
    minWidth: 320,
    minHeight: 240,
    parent,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  win.removeMenu();

  win.once('ready-to-show', () => {
    win.show();
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });

  if (devUrl !== undefined) {
    void win.loadURL(`${devUrl}#${NOTE_WINDOW_HASH}`);
  } else {
    void win.loadFile(indexPath, { hash: NOTE_WINDOW_HASH });
  }
  return win.webContents;
}
