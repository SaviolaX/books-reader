import { useEffect, useRef, useState } from 'react';
import { findTocItem } from '@shared/pure/toc';
import type { Location, TocItem } from '@shared/types';
import { EngineError, createBookView } from '@renderer/engine/registry';
import type { BookInfo, BookView } from '@renderer/engine/BookView';
import { TocPanel } from '../contents/TocPanel';
import { loadPosition, savePosition } from './position-store';

const SAVE_DELAY_MS = 1000;

type Status =
  { kind: 'loading' } | { kind: 'ready'; info: BookInfo } | { kind: 'error'; message: string };

function messageOf(e: unknown): string {
  if (e instanceof EngineError) return e.message;
  return 'This book could not be opened.';
}

interface Props {
  file: File;
  onClose: () => void;
}

export function Reader({ file, onClose }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<BookView | null>(null);
  const [status, setStatus] = useState<Status>({ kind: 'loading' });
  const [toc, setToc] = useState<TocItem[]>([]);
  const [fraction, setFraction] = useState(0);
  const [currentId, setCurrentId] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    // Mutated from async callbacks, so kept in one object (plain `let`s get narrowed wrongly).
    const session: {
      cancelled: boolean;
      view: BookView | null;
      timer: ReturnType<typeof setTimeout> | undefined;
      pending: Location | null;
      // Positions are only saved once the book is displayed, so a half-finished layout never
      // overwrites the stored position.
      saving: boolean;
    } = { cancelled: false, view: null, timer: undefined, pending: null, saving: false };

    // A function call, so TypeScript does not assume the flag is unchanged across `await`.
    const isCancelled = (): boolean => session.cancelled;

    const flush = (): void => {
      clearTimeout(session.timer);
      if (session.pending) savePosition(file, session.pending);
      session.pending = null;
    };

    void (async () => {
      try {
        const view = await createBookView(file, host);
        if (isCancelled()) {
          view.destroy();
          return;
        }
        session.view = view;
        viewRef.current = view;
        view.on('relocate', (e) => {
          setFraction(e.fraction);
          setCurrentId(e.tocItemId);
          if (!session.saving) return;
          session.pending = e.location;
          clearTimeout(session.timer);
          session.timer = setTimeout(flush, SAVE_DELAY_MS);
        });
        const info = await view.open(file, loadPosition(file));
        if (isCancelled()) return;
        setToc(view.toc());
        session.saving = true;
        setStatus({ kind: 'ready', info });
      } catch (e) {
        if (!isCancelled()) setStatus({ kind: 'error', message: messageOf(e) });
      }
    })();

    window.addEventListener('beforeunload', flush);
    return () => {
      session.cancelled = true;
      window.removeEventListener('beforeunload', flush);
      flush();
      viewRef.current = null;
      session.view?.destroy();
    };
  }, [file]);

  const section = currentId === null ? null : (findTocItem(toc, currentId)?.label.trim() ?? null);

  return (
    <div className="reader">
      <header className="reader-bar">
        <button type="button" onClick={onClose}>
          ← Library
        </button>
        <span className="reader-title">
          {status.kind === 'ready' ? status.info.title : file.name}
        </span>
      </header>

      {status.kind === 'error' ? (
        <div className="reader-error" role="alert">
          <p>{status.message}</p>
        </div>
      ) : (
        <div className="reader-body">
          <aside className="reader-toc">
            <TocPanel
              items={toc}
              currentId={currentId}
              onSelect={(id) => {
                void viewRef.current?.goToTocItem(id);
              }}
            />
          </aside>
          <div className="reader-view" ref={hostRef} />
        </div>
      )}

      <footer className="reader-status">
        <span>{section ?? ''}</span>
        <span>{status.kind === 'ready' ? `${String(Math.round(fraction * 100))}%` : ''}</span>
      </footer>
    </div>
  );
}
