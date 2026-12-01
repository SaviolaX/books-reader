import { describe, expect, it } from 'vitest';
import { parseNoteText, parseNoteWindowInit } from '@shared/pure/note-window';
import { MAX_NOTE_LENGTH } from '@shared/pure/notes';

const good = { tocId: '3', label: 'Ch 3', text: 'hello', bookTitle: 'Book' };

describe('parseNoteWindowInit', () => {
  it('accepts a good payload and cuts long strings', () => {
    expect(parseNoteWindowInit(good)).toEqual(good);
    const long = parseNoteWindowInit({ ...good, text: 'x'.repeat(MAX_NOTE_LENGTH + 5) });
    expect(long?.text).toHaveLength(MAX_NOTE_LENGTH);
  });

  it.each([
    null,
    'x',
    [],
    {},
    { ...good, tocId: '' },
    { ...good, tocId: 'x'.repeat(101) },
    { ...good, tocId: 5 },
    { ...good, label: 5 },
    { ...good, text: null },
    { ...good, bookTitle: undefined },
  ])('rejects %j', (value) => {
    expect(parseNoteWindowInit(value)).toBeNull();
  });
});

describe('parseNoteText', () => {
  it('accepts strings only', () => {
    expect(parseNoteText('')).toBe('');
    expect(parseNoteText('a')).toBe('a');
    expect(parseNoteText(5)).toBeNull();
    expect(parseNoteText(null)).toBeNull();
    expect(parseNoteText('x'.repeat(MAX_NOTE_LENGTH + 1))).toHaveLength(MAX_NOTE_LENGTH);
  });
});
