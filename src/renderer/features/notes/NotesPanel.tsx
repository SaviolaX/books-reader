import { useState } from 'react';
import {
  MAX_NOTE_LENGTH,
  noteExcerpt,
  notesFileName,
  notesToMarkdown,
  orderNotes,
} from '@shared/pure/notes';
import type { Note, TocItem } from '@shared/types';

interface Props {
  notes: readonly Note[];
  toc: readonly TocItem[];
  /** The contents entry the reader is under; `null` when there is none. */
  current: { id: string; label: string } | null;
  bookTitle: string;
  /** Saves a note (blank text deletes it); returns a message if nothing was saved. */
  onSave: (tocId: string, label: string, text: string) => string | null;
  onDelete: (tocId: string) => void;
  /** Called only for a click by the user. */
  onOpen: (tocId: string) => void;
}

interface Draft {
  tocId: string;
  label: string;
  text: string;
}

export function NotesPanel({ notes, toc, current, bookTitle, onSave, onDelete, onOpen }: Props) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const rows = orderNotes(toc, notes);

  function startEdit(tocId: string, label: string): void {
    const existing = notes.find((n) => n.tocId === tocId);
    setDraft({ tocId, label, text: existing?.text ?? '' });
    setMessage(null);
  }

  function commit(): void {
    if (draft === null) return;
    const problem = onSave(draft.tocId, draft.label, draft.text);
    if (problem === null) {
      setDraft(null);
      setMessage(null);
    } else {
      setMessage(problem);
    }
  }

  function remove(tocId: string): void {
    if (window.confirm('Delete this note?')) onDelete(tocId);
  }

  function copyMarkdown(): void {
    navigator.clipboard.writeText(notesToMarkdown(bookTitle, toc, notes)).then(
      () => {
        setMessage('Copied as Markdown.');
      },
      () => {
        setMessage('Could not copy.');
      },
    );
  }

  function saveFile(): void {
    const blob = new Blob([notesToMarkdown(bookTitle, toc, notes)], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = notesFileName(bookTitle);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 10_000);
    setMessage(null);
  }

  const hasHere = current !== null && notes.some((n) => n.tocId === current.id);

  return (
    <section aria-label="Notes">
      {draft === null ? (
        <button
          type="button"
          className="note-add"
          disabled={current === null}
          onClick={() => {
            if (current !== null) startEdit(current.id, current.label);
          }}
        >
          {hasHere ? 'Edit the note of this section' : 'Add a note to this section'}
        </button>
      ) : (
        <div className="note-editor">
          <div className="note-editor-title">{draft.label || '(untitled)'}</div>
          <textarea
            aria-label="Note"
            maxLength={MAX_NOTE_LENGTH}
            value={draft.text}
            autoFocus
            onChange={(e) => {
              setDraft({ ...draft, text: e.target.value });
            }}
          />
          <div className="appearance-inline">
            <button type="button" onClick={commit}>
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setMessage(null);
              }}
            >
              Cancel
            </button>
          </div>
          <small className="appearance-hint">Saving an empty note deletes it.</small>
        </div>
      )}

      {message !== null && (
        <p role="status" className="bookmark-message">
          {message}
        </p>
      )}

      {rows.length === 0 ? (
        <p className="toc-empty">No notes</p>
      ) : (
        <ul className="note-list">
          {rows.map((row) => (
            <li key={row.note.tocId} className="note-row">
              <button
                type="button"
                className="note-link"
                disabled={row.orphan}
                title={row.orphan ? 'This contents entry no longer exists' : 'Go to this section'}
                onClick={() => {
                  onOpen(row.note.tocId);
                }}
              >
                <span>{row.label || '(untitled)'}</span>
                <small>{noteExcerpt(row.note.text)}</small>
              </button>
              <button
                type="button"
                className="note-edit"
                aria-label={`Edit note: ${row.label}`}
                title="Edit note"
                onClick={() => {
                  startEdit(row.note.tocId, row.label);
                }}
              >
                ✎
              </button>
              <button
                type="button"
                className="note-delete"
                aria-label={`Delete note: ${row.label}`}
                title="Delete note"
                onClick={() => {
                  remove(row.note.tocId);
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="appearance-inline note-export">
        <button type="button" disabled={rows.length === 0} onClick={copyMarkdown}>
          Copy as Markdown
        </button>
        <button type="button" disabled={rows.length === 0} onClick={saveFile}>
          Save .md
        </button>
      </div>
    </section>
  );
}
