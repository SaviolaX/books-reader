import { describe, expect, it } from 'vitest';
import { BOOK_DATA_MIGRATIONS, emptyBookData, parseBookData } from '@shared/pure/book-data';
import {
  MAX_BOOKMARKS,
  MAX_LABEL_LENGTH,
  addBookmark,
  defaultBookmarkLabel,
  parseBookmarks,
  removeBookmark,
} from '@shared/pure/bookmarks';
import { migrate } from '@shared/pure/migrate';
import type { Bookmark, Location } from '@shared/types';

const at = (n: number): Location => ({ kind: 'cfi', cfi: `epubcfi(/6/${String(n)})` });
const mark = (id: string, n: number): Bookmark => ({
  id,
  location: at(n),
  label: `Mark ${id}`,
  createdAt: 1000,
});

describe('parseBookmarks', () => {
  it('keeps good entries and trims labels', () => {
    expect(parseBookmarks([{ id: 'a', location: at(2), label: '  Hi  ', createdAt: 5 }])).toEqual([
      { id: 'a', location: at(2), label: 'Hi', createdAt: 5 },
    ]);
  });

  it('drops malformed entries one by one', () => {
    const good = mark('ok', 2);
    const parsed = parseBookmarks([
      null,
      'x',
      [],
      {},
      { ...good, id: '' },
      { ...good, id: 5 },
      { ...good, location: { kind: 'cfi', cfi: 'nope' } },
      { ...good, label: 5 },
      { ...good, createdAt: Number.NaN },
      { ...good, createdAt: '1' },
      good,
    ]);
    expect(parsed).toEqual([good]);
  });

  it('ignores repeated ids and non-arrays', () => {
    expect(parseBookmarks([mark('a', 2), mark('a', 4)])).toEqual([mark('a', 2)]);
    expect(parseBookmarks('x')).toEqual([]);
    expect(parseBookmarks(undefined)).toEqual([]);
  });

  it('limits the count and the label length', () => {
    const many = Array.from({ length: MAX_BOOKMARKS + 50 }, (_, i) => mark(`b${String(i)}`, i));
    expect(parseBookmarks(many)).toHaveLength(MAX_BOOKMARKS);
    const long = parseBookmarks([{ ...mark('a', 2), label: 'x'.repeat(500) }]);
    expect(long[0]?.label).toHaveLength(MAX_LABEL_LENGTH);
  });
});

describe('addBookmark / removeBookmark', () => {
  const entry = { id: 'n', location: at(8), label: ' New ', now: 42 };

  it('puts the newest first and trims the label', () => {
    const r = addBookmark([mark('a', 2)], entry);
    expect(r).toEqual({
      ok: true,
      bookmarks: [{ id: 'n', location: at(8), label: 'New', createdAt: 42 }, mark('a', 2)],
    });
  });

  it('refuses the same spot', () => {
    expect(addBookmark([mark('a', 8)], entry)).toEqual({ ok: false, reason: 'EXISTS' });
    const pdf = (fraction: number): Location => ({ kind: 'pdf', page: 3, fraction });
    const list = [{ ...mark('p', 1), location: pdf(0.5) }];
    expect(addBookmark(list, { ...entry, location: pdf(0.505) })).toEqual({
      ok: false,
      reason: 'EXISTS',
    });
    expect(addBookmark(list, { ...entry, location: pdf(0.7) }).ok).toBe(true);
  });

  it('stops at the limit', () => {
    const full = Array.from({ length: MAX_BOOKMARKS }, (_, i) => mark(`b${String(i)}`, i + 100));
    expect(addBookmark(full, entry)).toEqual({ ok: false, reason: 'TOO_MANY' });
  });

  it('removes by id and leaves unknown ids alone', () => {
    const list = [mark('a', 2), mark('b', 4)];
    expect(removeBookmark(list, 'a')).toEqual([mark('b', 4)]);
    expect(removeBookmark(list, 'zzz')).toEqual(list);
  });
});

describe('defaultBookmarkLabel', () => {
  it('uses the section name and the progress', () => {
    expect(defaultBookmarkLabel(at(2), 'Chapter 2', 0.404)).toBe('Chapter 2 \u00b7 40%');
  });

  it('falls back to the page (PDF) or a plain word', () => {
    const pdf: Location = { kind: 'pdf', page: 7, fraction: 0 };
    expect(defaultBookmarkLabel(pdf, null, 0.1)).toBe('Page 7 \u00b7 10%');
    expect(defaultBookmarkLabel(at(2), '   ', 0.5)).toBe('Bookmark \u00b7 50%');
  });

  it('clamps bad fractions and keeps the progress when the section name is long', () => {
    expect(defaultBookmarkLabel(at(2), 'A', Number.NaN)).toBe('A \u00b7 0%');
    expect(defaultBookmarkLabel(at(2), 'A', 1.5)).toBe('A \u00b7 100%');
    const label = defaultBookmarkLabel(at(2), 'x'.repeat(500), 0.25);
    expect(label).toHaveLength(MAX_LABEL_LENGTH);
    expect(label.endsWith('25%')).toBe(true);
  });
});

describe('book data migrations', () => {
  it('upgrades a version 1 file and keeps its position', () => {
    const position = { kind: 'cfi', cfi: 'epubcfi(/6/4!/4/2/1:0)' };
    const r = migrate({ version: 1, position }, BOOK_DATA_MIGRATIONS);
    expect(r.ok && parseBookData(r.data)).toEqual({
      version: 3,
      position,
      bookmarks: [],
      notes: [],
    });
  });

  it('upgrades a version 2 file and keeps its bookmarks', () => {
    const good = mark('ok', 2);
    const r = migrate({ version: 2, position: null, bookmarks: [good] }, BOOK_DATA_MIGRATIONS);
    expect(r.ok && parseBookData(r.data)).toEqual({
      version: 3,
      position: null,
      bookmarks: [good],
      notes: [],
    });
  });

  it('keeps good bookmarks, drops bad ones, and still validates the position', () => {
    const good = mark('ok', 2);
    expect(parseBookData({ version: 3, position: null, bookmarks: [good, { id: 5 }] })).toEqual({
      version: 3,
      position: null,
      bookmarks: [good],
      notes: [],
    });
    expect(parseBookData({ version: 3, bookmarks: 'x' })).toEqual(emptyBookData());
  });
});
