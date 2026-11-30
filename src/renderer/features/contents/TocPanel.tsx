import { useEffect, useRef, useState } from 'react';
import { findAncestorIds } from '@shared/pure/toc';
import type { TocItem } from '@shared/types';

interface Props {
  items: readonly TocItem[];
  currentId: string | null;
  /** Ids of entries that have a note; they get a marker. */
  markedIds?: ReadonlySet<string>;
  /** Called only for a click by the user, never for the automatic highlight. */
  onSelect: (id: string) => void;
}

interface Seen {
  items: readonly TocItem[];
  id: string | null;
}

export function TocPanel({ items, currentId, markedIds, onSelect }: Props) {
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const [seen, setSeen] = useState<Seen>({ items, id: null });
  const currentRef = useRef<HTMLButtonElement>(null);

  // When the reading position (or the contents) changes, open the parents of the current entry once.
  // After that the user decides: a parent can be closed even while it contains the current entry.
  if (seen.items !== items || seen.id !== currentId) {
    setSeen({ items, id: currentId });
    if (currentId !== null) {
      const ancestors = findAncestorIds(items, currentId);
      if (ancestors.length > 0) setOpened((prev) => new Set([...prev, ...ancestors]));
    }
  }

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' });
  }, [currentId]);

  function toggle(id: string): void {
    setOpened((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function renderItems(list: readonly TocItem[]) {
    return (
      <ul>
        {list.map((item) => {
          const hasChildren = item.subitems.length > 0;
          const isOpen = opened.has(item.id);
          const isCurrent = item.id === currentId;
          return (
            <li key={item.id}>
              <div className="toc-row">
                {hasChildren ? (
                  <button
                    type="button"
                    className="toc-toggle"
                    aria-label={isOpen ? 'Collapse' : 'Expand'}
                    aria-expanded={isOpen}
                    onClick={() => {
                      toggle(item.id);
                    }}
                  >
                    {isOpen ? '▾' : '▸'}
                  </button>
                ) : (
                  <span className="toc-toggle" />
                )}
                <button
                  type="button"
                  ref={isCurrent ? currentRef : null}
                  className={isCurrent ? 'toc-link current' : 'toc-link'}
                  aria-current={isCurrent ? 'location' : undefined}
                  onClick={() => {
                    onSelect(item.id);
                  }}
                >
                  {item.label || '(untitled)'}
                </button>
                {markedIds?.has(item.id) === true && (
                  <span
                    className="toc-note-mark"
                    role="img"
                    aria-label="Has a note"
                    title="Has a note"
                  >
                    ✎
                  </span>
                )}
              </div>
              {hasChildren && isOpen && renderItems(item.subitems)}
            </li>
          );
        })}
      </ul>
    );
  }

  if (items.length === 0) return <p className="toc-empty">No contents</p>;
  return <nav aria-label="Contents">{renderItems(items)}</nav>;
}
