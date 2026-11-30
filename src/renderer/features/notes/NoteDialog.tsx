import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_NOTE_LENGTH } from '@shared/pure/notes';

const AUTOSAVE_MS = 600;

interface Props {
  label: string;
  initialText: string;
  /** Called with the full text; blank text deletes the note. */
  onSave: (text: string) => void;
  onClose: () => void;
}

/** Note editor over the book. Saves by itself while typing and when it closes. */
export function NoteDialog({ label, initialText, onSave, onClose }: Props) {
  const [text, setText] = useState(initialText);
  const textRef = useRef(initialText);
  const dirtyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saveRef = useRef(onSave);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    saveRef.current = onSave;
  });

  const flush = useCallback((): void => {
    clearTimeout(timerRef.current);
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    saveRef.current(textRef.current);
  }, []);

  // Whatever way the dialog goes away, unsaved text is written first.
  useEffect(() => flush, [flush]);

  useEffect(() => {
    const field = fieldRef.current;
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  }, []);

  function close(): void {
    flush();
    onClose();
  }

  return (
    <div
      className="note-dialog-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className="note-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Note"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            close();
          }
        }}
      >
        <div className="note-dialog-head">
          <strong>{label || '(untitled)'}</strong>
          <button type="button" onClick={close}>
            Done
          </button>
        </div>
        <textarea
          ref={fieldRef}
          aria-label="Note text"
          maxLength={MAX_NOTE_LENGTH}
          value={text}
          onChange={(e) => {
            const next = e.target.value;
            setText(next);
            textRef.current = next;
            dirtyRef.current = true;
            clearTimeout(timerRef.current);
            timerRef.current = setTimeout(flush, AUTOSAVE_MS);
          }}
        />
        <small className="appearance-hint">
          Saved automatically. Closing with an empty note deletes it.
        </small>
      </div>
    </div>
  );
}
