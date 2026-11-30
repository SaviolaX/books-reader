import { describe, expect, it } from 'vitest';
import {
  MAX_NOTES,
  MAX_NOTE_LENGTH,
  flattenToc,
  getNote,
  noteExcerpt,
  notesFileName,
  notesToMarkdown,
  orderNotes,
  parseNotes,
  removeNote,
  upsertNote,
} from '@shared/pure/notes';
import type { Note, TocItem } from '@shared/types';

const note = (tocId: string, text = `Text ${tocId}`, label = `L${tocId}`): Note => ({
  tocId,
  label,
  text,
  updatedAt: 1000,
});
const leaf = (id: string): TocItem => ({ id, label: `L${id}`, subitems: [] });
const toc: TocItem[] = [
  {
    id: '0',
    label: 'Part I',
    subitems: [leaf('1'), { id: '2', label: 'Ch 2', subitems: [leaf('3')] }],
  },
  leaf('4'),
];

describe('parseNotes', () => {
  it('keeps good entries, trims text and collapses labels', () => {
    expect(parseNotes([{ tocId: '1', label: ' A\n B ', text: '  hi  ', updatedAt: 5 }])).toEqual([
      { tocId: '1', label: 'A B', text: 'hi', updatedAt: 5 },
    ]);
  });

  it('drops malformed entries, blank notes and repeated ids one by one', () => {
    const good = note('1');
    expect(
      parseNotes([
        null,
        'x',
        [],
        {},
        { ...good, tocId: '' },
        { ...good, tocId: 5 },
        { ...good, label: 5 },
        { ...good, text: 5 },
        { ...good, text: '   ' },
        { ...good, updatedAt: Number.NaN },
        { ...good, updatedAt: '1' },
        good,
        { ...good, text: 'second' },
      ]),
    ).toEqual([good]);
    expect(parseNotes('x')).toEqual([]);
    expect(parseNotes(undefined)).toEqual([]);
  });

  it('limits the count and the text length', () => {
    const many = Array.from({ length: MAX_NOTES + 20 }, (_, i) => note(String(i)));
    expect(parseNotes(many)).toHaveLength(MAX_NOTES);
    const long = parseNotes([{ ...note('1'), text: 'x'.repeat(MAX_NOTE_LENGTH + 10) }]);
    expect(long[0]?.text).toHaveLength(MAX_NOTE_LENGTH);
  });
});

describe('upsertNote / removeNote / getNote', () => {
  const entry = { tocId: '2', label: ' Ch 2 ', text: ' New text ', now: 42 };

  it('adds a note, trimming text and label', () => {
    expect(upsertNote([note('1')], entry)).toEqual({
      ok: true,
      notes: [note('1'), { tocId: '2', label: 'Ch 2', text: 'New text', updatedAt: 42 }],
    });
  });

  it('replaces the note of the same entry in place', () => {
    const r = upsertNote([note('2'), note('1')], entry);
    expect(r.ok && r.notes.map((n) => n.tocId)).toEqual(['2', '1']);
    expect(r.ok && r.notes[0]?.text).toBe('New text');
  });

  it('deletes on blank text, and tolerates a missing note', () => {
    expect(upsertNote([note('2'), note('1')], { ...entry, text: '  \n ' })).toEqual({
      ok: true,
      notes: [note('1')],
    });
    expect(upsertNote([note('1')], { ...entry, text: '' })).toEqual({
      ok: true,
      notes: [note('1')],
    });
  });

  it('refuses a bad id and too many notes, but still allows editing at the limit', () => {
    expect(upsertNote([], { ...entry, tocId: '' })).toEqual({ ok: false, reason: 'INVALID' });
    const full = Array.from({ length: MAX_NOTES }, (_, i) => note(`n${String(i)}`));
    expect(upsertNote(full, entry)).toEqual({ ok: false, reason: 'TOO_MANY' });
    expect(upsertNote(full, { ...entry, tocId: 'n3' }).ok).toBe(true);
  });

  it('removes and finds by id', () => {
    const list = [note('1'), note('2')];
    expect(removeNote(list, '1')).toEqual([note('2')]);
    expect(removeNote(list, 'zzz')).toEqual(list);
    expect(getNote(list, '2')).toEqual(note('2'));
    expect(getNote(list, 'zzz')).toBeNull();
  });
});

describe('flattenToc / orderNotes', () => {
  it('flattens in contents order with depth', () => {
    expect(flattenToc(toc).map((e) => [e.id, e.depth])).toEqual([
      ['0', 0],
      ['1', 1],
      ['2', 1],
      ['3', 2],
      ['4', 0],
    ]);
  });

  it('orders notes by contents, with notes of vanished entries last', () => {
    const rows = orderNotes(toc, [note('4'), note('gone'), note('3'), note('0')]);
    expect(rows.map((r) => [r.note.tocId, r.orphan, r.depth])).toEqual([
      ['0', false, 0],
      ['3', false, 2],
      ['4', false, 0],
      ['gone', true, 0],
    ]);
    expect(rows[1]?.label).toBe('L3');
  });
});

describe('notesToMarkdown', () => {
  it('writes the title, then a heading per note by depth, orphans last', () => {
    const md = notesToMarkdown('My\nBook', toc, [
      note('3', 'Deep'),
      note('0', 'Top\n\nTwo paragraphs'),
      note('gone', 'Lost', 'Old entry'),
    ]);
    expect(md).toBe(
      [
        '# My Book',
        '## Part I\n\nTop\n\nTwo paragraphs',
        '#### L3\n\nDeep',
        '## Old entry\n\nLost',
      ].join('\n\n') + '\n',
    );
  });

  it('has a fallback title and caps heading depth at 6', () => {
    expect(notesToMarkdown('  ', [], [])).toBe('# Notes\n');
    let deep: TocItem = leaf('x');
    for (let i = 0; i < 8; i++) deep = { id: `d${String(i)}`, label: 'D', subitems: [deep] };
    expect(notesToMarkdown('B', [deep], [note('x')])).toContain('\n###### Lx\n');
  });
});

describe('notesFileName / noteExcerpt', () => {
  it('makes a safe file name', () => {
    expect(notesFileName('A/B: C?')).toBe('A B C - notes.md');
    expect(notesFileName('')).toBe('Book - notes.md');
    expect(notesFileName('Name...')).toBe('Name - notes.md');
    expect(notesFileName('x'.repeat(200))).toBe(`${'x'.repeat(80)} - notes.md`);
  });

  it('shortens a note to one line', () => {
    expect(noteExcerpt('a\n b')).toBe('a b');
    const e = noteExcerpt('x'.repeat(200), 10);
    expect(e).toHaveLength(10);
    expect(e.endsWith('\u2026')).toBe(true);
  });
});
