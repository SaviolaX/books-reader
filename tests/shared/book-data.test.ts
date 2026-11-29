import { describe, expect, it } from 'vitest';
import { BOOK_DATA_MIGRATIONS, emptyBookData, parseBookData } from '@shared/pure/book-data';
import { SETTINGS_MIGRATIONS, defaultSettings, parseSettings } from '@shared/pure/settings';

describe('book data', () => {
  it('keeps the version in step with the migration list', () => {
    expect(emptyBookData().version).toBe(BOOK_DATA_MIGRATIONS.length + 1);
  });

  it('accepts empty data and a valid position', () => {
    expect(parseBookData({ version: 1, position: null })).toEqual(emptyBookData());
    expect(parseBookData({ version: 1 })).toEqual(emptyBookData());
    const position = { kind: 'cfi', cfi: 'epubcfi(/6/4!/4/2/1:0)' };
    expect(parseBookData({ version: 1, position })).toEqual({ version: 1, position });
  });

  it('rejects malformed data', () => {
    expect(parseBookData(null)).toBeNull();
    expect(parseBookData('x')).toBeNull();
    expect(parseBookData({ version: 2, position: null })).toBeNull();
    expect(parseBookData({ version: 1, position: { kind: 'cfi', cfi: 'nope' } })).toBeNull();
  });
});

describe('settings', () => {
  it('keeps the version in step with the migration list', () => {
    expect(defaultSettings().version).toBe(SETTINGS_MIGRATIONS.length + 1);
  });

  it('accepts version 2 and rejects the rest', () => {
    expect(parseSettings({ version: 2 })).toEqual(defaultSettings());
    expect(parseSettings({ version: 1 })).toBeNull();
    expect(parseSettings({ version: 3 })).toBeNull();
    expect(parseSettings(null)).toBeNull();
  });
});
