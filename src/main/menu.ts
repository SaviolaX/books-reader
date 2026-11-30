import { BrowserWindow, Menu, app, type MenuItemConstructorOptions } from 'electron';
import { IPC } from '@shared/ipc';
import {
  MAX_SHOWN,
  emptyMenuState,
  menuLabel,
  type MenuCommand,
  type MenuEntry,
  type MenuState,
} from '@shared/pure/menu';

type Click = NonNullable<MenuItemConstructorOptions['click']>;

/** A click sends the command to the window the menu belongs to; the reader does the work. */
const send =
  (command: MenuCommand): Click =>
  (_item, win) => {
    if (win === undefined) return;
    BrowserWindow.fromId(win.id)?.webContents.send(IPC.menuCommand, command);
  };

function listItems(
  entries: readonly MenuEntry[],
  make: (entry: MenuEntry) => MenuItemConstructorOptions,
): MenuItemConstructorOptions[] {
  if (entries.length === 0) return [{ label: 'None', enabled: false }];
  const items = entries.slice(0, MAX_SHOWN).map(make);
  if (entries.length > MAX_SHOWN) {
    items.push({ label: `\u2026 and ${String(entries.length - MAX_SHOWN)} more`, enabled: false });
  }
  return items;
}

function buildTemplate(state: MenuState): MenuItemConstructorOptions[] {
  const dev: MenuItemConstructorOptions[] = app.isPackaged
    ? []
    : [{ role: 'reload' }, { role: 'toggleDevTools' }];
  const hasNotes = state.notes.length > 0;

  return [
    { label: '&File', submenu: [{ role: 'quit' }] },
    {
      label: '&Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    { label: '&View', submenu: [...dev, { role: 'togglefullscreen' }] },
    {
      label: '&Bookmarks',
      submenu: [
        {
          label: 'Add Bookmark Here',
          accelerator: 'CmdOrCtrl+D',
          enabled: state.bookOpen,
          click: send({ kind: 'add-bookmark' }),
        },
        { type: 'separator' },
        ...listItems(state.bookmarks, (entry) => ({
          label: menuLabel(entry.label),
          enabled: state.bookOpen,
          click: send({ kind: 'open-bookmark', id: entry.id }),
        })),
        { type: 'separator' },
        {
          label: 'Delete Bookmark',
          enabled: state.bookmarks.length > 0,
          submenu: listItems(state.bookmarks, (entry) => ({
            label: menuLabel(entry.label),
            click: send({ kind: 'delete-bookmark', id: entry.id }),
          })),
        },
      ],
    },
    {
      label: '&Notes',
      submenu: [
        {
          label: 'Edit Note for This Section\u2026',
          accelerator: 'CmdOrCtrl+Shift+N',
          enabled: state.bookOpen,
          click: send({ kind: 'edit-note' }),
        },
        { type: 'separator' },
        ...listItems(state.notes, (entry) => ({
          label: menuLabel(entry.label),
          enabled: state.bookOpen,
          click: send({ kind: 'open-note', id: entry.id }),
        })),
        { type: 'separator' },
        {
          label: 'Delete Note',
          enabled: hasNotes,
          submenu: listItems(state.notes, (entry) => ({
            label: menuLabel(entry.label),
            click: send({ kind: 'delete-note', id: entry.id }),
          })),
        },
        { type: 'separator' },
        { label: 'Copy All as Markdown', enabled: hasNotes, click: send({ kind: 'copy-notes' }) },
        {
          label: 'Save as Markdown\u2026',
          enabled: hasNotes,
          click: send({ kind: 'save-notes' }),
        },
      ],
    },
    { role: 'windowMenu' },
  ];
}

/** Installs the application menu; `update` rebuilds it for a new list of bookmarks and notes. */
export function installAppMenu(): { update(state: MenuState): void } {
  const apply = (state: MenuState): void => {
    Menu.setApplicationMenu(Menu.buildFromTemplate(buildTemplate(state)));
  };
  apply(emptyMenuState());
  return { update: apply };
}
