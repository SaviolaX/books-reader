import { notesFileName, notesToMarkdown } from '@shared/pure/notes';
import type { Note, TocItem } from '@shared/types';

/** Copies all notes as one Markdown document; `false` if the clipboard refused. */
export async function copyNotesMarkdown(
  title: string,
  toc: readonly TocItem[],
  notes: readonly Note[],
): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(notesToMarkdown(title, toc, notes));
    return true;
  } catch {
    return false;
  }
}

/** Saves a `.md` file through a browser download (Electron should show its Save dialog). */
export function saveNotesFile(
  title: string,
  toc: readonly TocItem[],
  notes: readonly Note[],
): void {
  const blob = new Blob([notesToMarkdown(title, toc, notes)], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = notesFileName(title);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}
