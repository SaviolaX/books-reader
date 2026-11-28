import { join } from 'node:path';
import { BrowserWindow, shell } from 'electron';

export function createMainWindow(devUrl: string | undefined, indexPath: string): BrowserWindow {
  const win = new BrowserWindow({
    width: 1100,
    height: 800,
    show: false,
    webPreferences: {
      // The preload bundle is CommonJS: sandboxed preloads cannot be ES modules.
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  // Never open new windows from the renderer; only https links go to the system browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:')) void shell.openExternal(url);
    return { action: 'deny' };
  });

  // Block in-app navigation (a dropped file must not replace the UI).
  win.webContents.on('will-navigate', (event, url) => {
    const isOwnDevPage = devUrl !== undefined && new URL(url).origin === new URL(devUrl).origin;
    if (!isOwnDevPage) event.preventDefault();
  });

  if (devUrl !== undefined) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(indexPath);
  }

  return win;
}
