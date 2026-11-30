import { describe, expect, it } from 'vitest';
import { emptyMenuState, menuLabel, parseMenuState } from '@shared/pure/menu';

describe('parseMenuState', () => {
  it('turns junk into an empty menu', () => {
    expect(parseMenuState(null)).toEqual(emptyMenuState());
    expect(parseMenuState('x')).toEqual(emptyMenuState());
    expect(parseMenuState({ bookOpen: 'yes', bookmarks: 5, notes: {} })).toEqual(emptyMenuState());
  });

  it('keeps good entries, drops bad ones one by one, and cleans labels', () => {
    const state = parseMenuState({
      bookOpen: true,
      bookmarks: [
        { id: 'a', label: ' A\n B ' },
        null,
        { id: '', label: 'x' },
        { id: 'b', label: 5 },
      ],
      notes: [{ id: '3', label: 'Ch' }],
    });
    expect(state).toEqual({
      bookOpen: true,
      bookmarks: [{ id: 'a', label: 'A B' }],
      notes: [{ id: '3', label: 'Ch' }],
    });
  });

  it('limits the number of entries', () => {
    const many = Array.from({ length: 900 }, (_, i) => ({ id: String(i), label: 'x' }));
    expect(parseMenuState({ bookOpen: true, bookmarks: many }).bookmarks).toHaveLength(500);
  });
});

describe('menuLabel', () => {
  it('doubles ampersands, collapses whitespace, shortens and falls back', () => {
    expect(menuLabel('A & B')).toBe('A && B');
    expect(menuLabel(' a\n b ')).toBe('a b');
    expect(menuLabel('   ')).toBe('(untitled)');
    const long = menuLabel('x'.repeat(200));
    expect(long).toHaveLength(50);
    expect(long.endsWith('\u2026')).toBe(true);
  });
});
