import { useEffect, useRef, useState } from 'react';
import type { Excerpt } from '@shared/pure/pdf-search';
import { createSearchCursor, type SearchCursor } from '@shared/pure/search-cursor';
import type { Location } from '@shared/types';
import type { BookView, SearchHit } from '@renderer/engine/BookView';

interface Props {
  view: BookView;
  /** Changes when Ctrl+F is pressed again: focus and select the field. */
  focusToken: number;
  /** Shows a hit. `first` is true for the first hit of a search, the one that adds a Back entry. */
  onHit: (location: Location, first: boolean) => Promise<void>;
  onClose: () => void;
}

interface Session {
  cursor: SearchCursor<SearchHit>;
}

type Outcome =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'none' }
  | { kind: 'error' }
  | { kind: 'hit'; excerpt: Excerpt };

function Status({ outcome }: { outcome: Outcome }) {
  switch (outcome.kind) {
    case 'idle':
      return null;
    case 'busy':
      return <>Searching…</>;
    case 'none':
      return <>No matches</>;
    case 'error':
      return <>Search failed</>;
    case 'hit':
      return (
        <>
          {outcome.excerpt.pre}
          <strong>{outcome.excerpt.match}</strong>
          {outcome.excerpt.post}
        </>
      );
  }
}

export function SearchBar({ view, focusToken, onHit, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'idle' });
  const inputRef = useRef<HTMLInputElement>(null);
  const sessionRef = useRef<Session | null>(null);
  const firstHitRef = useRef(true);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [focusToken]);

  // Closing the bar ends the search and removes the highlights.
  useEffect(
    () => () => {
      const session = sessionRef.current;
      sessionRef.current = null;
      firstHitRef.current = true;
      if (session) void session.cursor.close();
      view.clearSearch();
    },
    [view],
  );

  /** Any change of the query or of Match case starts a new search on the next Enter. */
  function reset(): void {
    const session = sessionRef.current;
    sessionRef.current = null;
    if (session) void session.cursor.close();
    view.clearSearch();
    setOutcome({ kind: 'idle' });
  }

  async function run(direction: 'next' | 'prev'): Promise<void> {
    const text = query.trim();
    if (text === '') return;
    let session = sessionRef.current;
    if (session === null) {
      session = { cursor: createSearchCursor(view.search(text, { matchCase })) };
      sessionRef.current = session;
      firstHitRef.current = true;
    }
    setOutcome({ kind: 'busy' });
    try {
      const hit = await session.cursor[direction]();
      if (sessionRef.current !== session) return; // the query changed meanwhile
      if (hit === null) {
        setOutcome({ kind: 'none' });
        return;
      }
      const first = firstHitRef.current;
      firstHitRef.current = false;
      await onHit(hit.location, first);
      if (sessionRef.current === session) setOutcome({ kind: 'hit', excerpt: hit.excerpt });
    } catch (error) {
      console.warn('Search failed', error);
      if (sessionRef.current === session) setOutcome({ kind: 'error' });
    }
  }

  const empty = query.trim() === '';

  return (
    <div className="search-bar" role="search">
      <input
        ref={inputRef}
        type="text"
        placeholder="Find in book"
        aria-label="Find in book"
        value={query}
        onChange={(e) => {
          reset();
          setQuery(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void run(e.shiftKey ? 'prev' : 'next');
          } else if (e.key === 'Escape') {
            onClose();
          }
        }}
      />
      <button
        type="button"
        aria-label="Previous match"
        title="Previous (Shift+Enter)"
        disabled={empty}
        onClick={() => {
          void run('prev');
        }}
      >
        ↑
      </button>
      <button
        type="button"
        aria-label="Next match"
        title="Next (Enter)"
        disabled={empty}
        onClick={() => {
          void run('next');
        }}
      >
        ↓
      </button>
      <label className="appearance-inline">
        <input
          type="checkbox"
          checked={matchCase}
          onChange={(e) => {
            reset();
            setMatchCase(e.target.checked);
          }}
        />
        Match case
      </label>
      <span className="search-status" role="status">
        <Status outcome={outcome} />
      </span>
      <button type="button" aria-label="Close search" title="Close (Esc)" onClick={onClose}>
        ×
      </button>
    </div>
  );
}
