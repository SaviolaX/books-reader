import { describe, expect, it } from 'vitest';
import { BOOK_DATA_MIGRATIONS, emptyBookData, parseBookData } from '@shared/pure/book-data';
import { SETTINGS_MIGRATIONS, defaultSettings, parseSettings } from '@shared/pure/settings';

describe('book data', () => {
  it('keeps the version in step with the migration list', () => {
    expect(emptyBookData().version).toBe(BOOK_DATA_MIGRATIONS.length + 1);
  });

  it('accepts empty data and a valid position', () => {
    expect(parseBookData({ version: 3, position: null, bookmarks: [], notes: [] })).toEqual(
      emptyBookData(),
    );
    expect(parseBookData({ version: 3 })).toEqual(emptyBookData());
    const position = { kind: 'cfi', cfi: 'epubcfi(/6/4!/4/2/1:0)' };
    expect(parseBookData({ version: 3, position })).toEqual({
      version: 3,
      position,
      bookmarks: [],
      notes: [],
    });
  });

  it('rejects malformed data', () => {
    expect(parseBookData(null)).toBeNull();
    expect(parseBookData('x')).toBeNull();
    expect(parseBookData({ version: 4, position: null })).toBeNull();
    expect(parseBookData({ version: 2, position: null })).toBeNull();
    expect(parseBookData({ version: 3, position: { kind: 'cfi', cfi: 'nope' } })).toBeNull();
  });
});

describe('settings', () => {
  it('keeps the version in step with the migration list', () => {
    expect(defaultSettings().version).toBe(SETTINGS_MIGRATIONS.length + 1);
  });

  it('accepts version 3 and rejects the rest', () => {
    expect(parseSettings({ version: 3 })).toEqual(defaultSettings());
    expect(parseSettings({ version: 2 })).toBeNull();
    expect(parseSettings({ version: 4 })).toBeNull();
    expect(parseSettings(null)).toBeNull();
  });
});
