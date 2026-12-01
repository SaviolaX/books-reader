import { join } from 'node:path';
import { BrowserWindow } from 'electron';
import { NOTE_WINDOW_HASH } from '@shared/pure/note-window';

/** The note editor: the normal renderer page with `#note`, a child of the reader window. */
export function createNoteWindow(
  owner: BrowserWindow,
  devUrl: string | undefined,
  indexPath: string,
): BrowserWindow {
  const win = new BrowserWindow({
    width: 560,
    height: 520,
    minWidth: 320,
    minHeight: 240,
    parent: owner,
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
  return win;
}
