import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { resolveAppearance } from '@shared/pure/appearance';
import type { NoteWindowInit } from '@shared/pure/note-window';
import { MAX_NOTE_LENGTH } from '@shared/pure/notes';
import type { Theme } from '@shared/types';
import { loadSettings } from '../reader/settings-storage';

const AUTOSAVE_MS = 600;

type State =
  { kind: 'loading' } | { kind: 'ready'; init: NoteWindowInit; theme: Theme } | { kind: 'error' };

/** The content of the note window (the page loaded with `#note`). */
export function NoteWindow() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    const lifecycle = { cancelled: false };
    void (async () => {
      const [result, settings] = await Promise.all([
        window.ebr.getNoteWindowInit(),
        loadSettings(),
      ]);
      if (lifecycle.cancelled) return;
      if (!result.ok) {
        setState({ kind: 'error' });
        return;
      }
      document.title = `Note: ${result.data.label || result.data.bookTitle}`;
      setState({ kind: 'ready', init: result.data, theme: resolveAppearance(settings).theme });
    })();
    return () => {
      lifecycle.cancelled = true;
    };
  }, []);

  if (state.kind === 'loading') return null;
  if (state.kind === 'error') {
    return (
      <main className="note-window" role="alert">
        <p>This note could not be opened. Close the window and try again.</p>
      </main>
    );
  }
  return <NoteEditor init={state.init} theme={state.theme} />;
}

function NoteEditor({ init, theme }: { init: NoteWindowInit; theme: Theme }) {
  const [text, setText] = useState(init.text);
  const textRef = useRef(init.text);
  const dirtyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const flush = (): void => {
      clearTimeout(timerRef.current);
      if (!dirtyRef.current) return;
      dirtyRef.current = false;
      window.ebr.saveNoteText(textRef.current);
    };
    // Closing the window (X, Alt+F4, Esc) unloads the page: write what is still unsaved.
    window.addEventListener('beforeunload', flush);
    window.addEventListener('pagehide', flush);
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      flush();
      window.close();
    };
    window.addEventListener('keydown', onKey);
    const field = fieldRef.current;
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
    return () => {
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('keydown', onKey);
      flush();
    };
  }, []);

  function change(next: string): void {
    setText(next);
    textRef.current = next;
    dirtyRef.current = true;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (!dirtyRef.current) return;
      dirtyRef.current = false;
      window.ebr.saveNoteText(textRef.current);
    }, AUTOSAVE_MS);
  }

  const style = { '--ebr-bg': theme.bg, '--ebr-fg': theme.fg } as CSSProperties;
  return (
    <main className="note-window" style={style}>
      <header>
        <strong>{init.label || '(untitled)'}</strong>
        <small>{init.bookTitle}</small>
      </header>
      <textarea
        ref={fieldRef}
        aria-label="Note text"
        maxLength={MAX_NOTE_LENGTH}
        value={text}
        onChange={(e) => {
          change(e.target.value);
        }}
      />
      <small className="appearance-hint">
        Saved automatically. Esc or closing the window finishes; an empty note is deleted.
      </small>
    </main>
  );
}
