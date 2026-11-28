import { join } from 'node:path';
import { app, BrowserWindow, session } from 'electron';
import { registerBookHandlers } from './ipc/books';
import { createMainWindow } from './windows/main-window';

const devUrl = process.env['ELECTRON_RENDERER_URL'];
const indexPath = join(__dirname, '../renderer/index.html');

void app.whenReady().then(() => {
  // The app needs no web permissions (camera, geolocation, notifications, ...).
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => {
    callback(false);
  });

  registerBookHandlers({ devUrl, indexPath });
  createMainWindow(devUrl, indexPath);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow(devUrl, indexPath);
  });
});

app.on('window-all-closed', () => {
  app.quit();
});
