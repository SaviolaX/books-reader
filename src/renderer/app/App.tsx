import { useState, type DragEvent } from 'react';
import { NoteWindow } from '@renderer/features/notes/NoteWindow';
import { Reader } from '@renderer/features/reader/Reader';
import { openDropped, openWithDialog, type OpenOutcome } from './open-book';

export function App() {
  // The note editor window loads this same page with #note.
  if (window.location.hash === '#note') return <NoteWindow />;
  return <MainApp />;
}

function MainApp() {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  function handle(outcome: OpenOutcome): void {
    if (outcome.kind === 'opened') {
      setFile(outcome.file);
      setError(null);
    } else if (outcome.kind === 'error') {
      setError(outcome.message);
    }
  }

  function onDrop(e: DragEvent<HTMLElement>): void {
    e.preventDefault();
    setDragging(false);
    handle(openDropped(e.dataTransfer.files[0]));
  }

  if (file !== null) {
    return (
      <Reader
        file={file}
        onClose={() => {
          setFile(null);
        }}
      />
    );
  }

  return (
    <main
      className={dragging ? 'app dragging' : 'app'}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => {
        setDragging(false);
      }}
      onDrop={onDrop}
    >
      <h1>Ebooks Reader</h1>
      <button
        type="button"
        onClick={() => {
          void openWithDialog().then(handle);
        }}
      >
        Open book…
      </button>
      <p>or drop an EPUB, FB2 or PDF file here</p>

      {error !== null && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </main>
  );
}
