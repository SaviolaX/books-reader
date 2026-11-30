import { describe, expect, it } from 'vitest';
import {
  buildPageText,
  findMatches,
  makeExcerpt,
  searchItemsFromContent,
  topAtOffset,
} from '@shared/pure/pdf-search';

describe('searchItemsFromContent', () => {
  it('keeps text items, drops marked content and malformed entries', () => {
    const items = searchItemsFromContent([
      { str: 'Hi', transform: [1, 0, 0, 1, 10, 700], height: 12, hasEOL: true },
      { type: 'beginMarkedContent', id: 'x' },
      { str: 'bad', transform: [1] },
      null,
      { str: 'No height', transform: [1, 0, 0, 1, 0, 50] },
    ]);
    expect(items).toEqual([
      { str: 'Hi', top: 712, eol: true },
      { str: 'No height', top: 50, eol: false },
    ]);
  });
});

describe('buildPageText', () => {
  it('collapses whitespace and treats a line end as a space', () => {
    const page = buildPageText([
      { str: 'Hello  ', top: 700, eol: false },
      { str: ' wor', top: 700, eol: false },
      { str: 'ld', top: 700, eol: true },
      { str: 'Next line', top: 680, eol: false },
    ]);
    expect(page.text).toBe('Hello world Next line');
    expect(page.spans.map((s) => s.start)).toEqual([0, 6, 9, 12]);
  });

  it('finds the top at an offset', () => {
    const page = buildPageText([
      { str: 'abc', top: 700, eol: true },
      { str: 'def', top: 680, eol: false },
    ]);
    expect(topAtOffset(page.spans, 0)).toBe(700);
    expect(topAtOffset(page.spans, 3)).toBe(700);
    expect(topAtOffset(page.spans, 4)).toBe(680);
    expect(topAtOffset([], 0)).toBeNull();
  });
});

describe('findMatches', () => {
  it('finds all non-overlapping matches, ignoring case by default', () => {
    expect(findMatches('Aaaa aa', 'aa', false)).toEqual([
      { start: 0, end: 2 },
      { start: 2, end: 4 },
      { start: 5, end: 7 },
    ]);
  });

  it('can match case and collapses whitespace in the query', () => {
    expect(findMatches('Foo foo', 'foo', true)).toEqual([{ start: 4, end: 7 }]);
    expect(findMatches('one two', '  one   two ', false)).toEqual([{ start: 0, end: 7 }]);
  });

  it('returns nothing for an empty query or no hit', () => {
    expect(findMatches('abc', '', false)).toEqual([]);
    expect(findMatches('abc', '   ', false)).toEqual([]);
    expect(findMatches('abc', 'z', false)).toEqual([]);
  });

  it('keeps offsets right when lowercasing would change the length', () => {
    const text = 'İstanbul abc';
    for (const m of findMatches(text, 'abc', false)) {
      expect(text.slice(m.start, m.end).toLowerCase()).toBe('abc');
    }
  });
});

describe('makeExcerpt', () => {
  const text = 'x'.repeat(60) + 'NEEDLE' + 'y'.repeat(60);

  it('adds ellipses where the text was cut', () => {
    const e = makeExcerpt(text, { start: 60, end: 66 }, 10);
    expect(e).toEqual({
      pre: `\u2026${'x'.repeat(10)}`,
      match: 'NEEDLE',
      post: `${'y'.repeat(10)}\u2026`,
    });
  });

  it('has no ellipsis at the page edges', () => {
    expect(makeExcerpt('NEEDLE', { start: 0, end: 6 })).toEqual({
      pre: '',
      match: 'NEEDLE',
      post: '',
    });
  });
});
