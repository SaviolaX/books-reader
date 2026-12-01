import { join } from 'node:path';
import { app, BrowserWindow, session } from 'electron';
import { registerBookHandlers } from './ipc/books';
import { registerMenu } from './ipc/menu';
import { registerNoteWindows } from './ipc/notes';
import { registerStorageHandlers } from './ipc/storage';
import { whenWritesSettled } from './services/json-store';
import { createStorage } from './services/storage';
import { createMainWindow } from './windows/main-window';

const devUrl = process.env['ELECTRON_RENDERER_URL'];
const indexPath = join(__dirname, '../renderer/index.html');

void app.whenReady().then(() => {
  // The app needs no web permissions (camera, geolocation, notifications, ...).
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => {
    callback(false);
  });

  registerBookHandlers({ devUrl, indexPath });
  registerStorageHandlers({ devUrl, indexPath }, createStorage(app.getPath('userData')));
  registerMenu({ devUrl, indexPath });
  registerNoteWindows({ devUrl, indexPath });
  createMainWindow(devUrl, indexPath);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow(devUrl, indexPath);
  });
});

app.on('window-all-closed', () => {
  app.quit();
});

// The reading position is saved while the window closes; let pending writes reach the disk first.
let writesFlushed = false;
app.on('before-quit', (event) => {
  if (writesFlushed) return;
  event.preventDefault();
  writesFlushed = true;
  void whenWritesSettled().finally(() => {
    app.quit();
  });
});
