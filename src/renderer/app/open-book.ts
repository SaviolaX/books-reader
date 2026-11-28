import { isSupportedFileName } from '@shared/pure/formats';

/** Result of the open flow as the UI needs it. */
export type OpenOutcome =
  { kind: 'opened'; file: File } | { kind: 'cancelled' } | { kind: 'error'; message: string };

/** File chosen through the native dialog (bytes come from main over IPC). */
export async function openWithDialog(): Promise<OpenOutcome> {
  const result = await window.ebr.openBookDialog();
  if (!result.ok) return { kind: 'error', message: result.message };
  if (result.data === null) return { kind: 'cancelled' };
  return { kind: 'opened', file: new File([result.data.bytes], result.data.name) };
}

/** File dropped onto the window (already a `File`; no file system access needed). */
export function openDropped(file: File | undefined): OpenOutcome {
  if (!file) return { kind: 'cancelled' };
  if (!isSupportedFileName(file.name)) {
    return { kind: 'error', message: `Unsupported file type: ${file.name}` };
  }
  return { kind: 'opened', file };
}
