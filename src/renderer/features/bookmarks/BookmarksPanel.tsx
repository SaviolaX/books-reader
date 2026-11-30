import { useState } from 'react';
import type { Bookmark } from '@shared/types';

interface Props {
  bookmarks: readonly Bookmark[];
  canAdd: boolean;
  /** Adds a bookmark at the current position; returns a message if nothing was added. */
  onAdd: () => string | null;
  /** Called only for a click by the user. */
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

export function BookmarksPanel({ bookmarks, canAdd, onAdd, onSelect, onDelete }: Props) {
  const [message, setMessage] = useState<string | null>(null);

  return (
    <section aria-label="Bookmarks">
      <button
        type="button"
        className="bookmark-add"
        disabled={!canAdd}
        onClick={() => {
          setMessage(onAdd());
        }}
      >
        Add bookmark here
      </button>
      {message !== null && (
        <p role="status" className="bookmark-message">
          {message}
        </p>
      )}
      {bookmarks.length === 0 ? (
        <p className="toc-empty">No bookmarks</p>
      ) : (
        <ul className="bookmark-list">
          {bookmarks.map((bookmark) => (
            <li key={bookmark.id} className="bookmark-row">
              <button
                type="button"
                className="bookmark-link"
                onClick={() => {
                  onSelect(bookmark.id);
                }}
              >
                <span>{bookmark.label || '(untitled)'}</span>
                <small>{new Date(bookmark.createdAt).toLocaleDateString()}</small>
              </button>
              <button
                type="button"
                className="bookmark-delete"
                aria-label={`Delete bookmark ${bookmark.label}`}
                title="Delete bookmark"
                onClick={() => {
                  onDelete(bookmark.id);
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
