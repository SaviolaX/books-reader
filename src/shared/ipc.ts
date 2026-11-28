import type { OpenedBook, Result } from './types';

/** Single source of truth for IPC channel names and payload types. */
export const IPC = {
  openBookDialog: 'books:open-dialog',
} as const;

/** The only API the preload script exposes to the renderer (as `window.ebr`). */
export interface EbrApi {
  /** Shows the native open dialog. Resolves with `data: null` when the user cancels. */
  openBookDialog(): Promise<Result<OpenedBook | null>>;
}
