import { describe, expect, it } from 'vitest';
import {
  addCustomTheme,
  deleteCustomTheme,
  importThemeCode,
  selectTheme,
  uniqueThemeName,
} from '@shared/pure/settings-edit';
import { defaultSettings } from '@shared/pure/settings';
import { encodeThemeCode } from '@shared/pure/theme-code';

const mine = { name: 'Mine', bg: '#102030', fg: '#eeeeee' };
const base = defaultSettings();

describe('addCustomTheme', () => {
  it('adds and selects', () => {
    const r = addCustomTheme(base, mine);
    expect(r).toEqual({
      ok: true,
      settings: { ...base, customThemes: [mine], themeName: 'Mine' },
    });
  });

  it('rejects invalid themes and taken names (ignoring case)', () => {
    expect(addCustomTheme(base, { name: 'x', bg: 'no', fg: '#000' })).toEqual({
      ok: false,
      reason: 'INVALID_THEME',
    });
    expect(addCustomTheme(base, { ...mine, name: 'dark' })).toEqual({
      ok: false,
      reason: 'NAME_TAKEN',
    });
  });

  it('stops at the limit', () => {
    let s = base;
    for (let i = 0; i < 50; i++) {
      const r = addCustomTheme(s, { ...mine, name: `T${String(i)}` });
      if (r.ok) s = r.settings;
    }
    expect(s.customThemes).toHaveLength(50);
    expect(addCustomTheme(s, mine)).toEqual({ ok: false, reason: 'TOO_MANY' });
  });
});

describe('importThemeCode', () => {
  it('imports and selects', () => {
    const r = importThemeCode(base, encodeThemeCode(mine));
    expect(r.ok && r.settings.themeName).toBe('Mine');
  });

  it('renames on a name clash instead of overwriting', () => {
    const r = importThemeCode(base, encodeThemeCode({ ...mine, name: 'Dark' }));
    expect(r.ok && r.settings.customThemes.map((t) => t.name)).toEqual(['Dark 2']);
  });

  it('reports a bad code', () => {
    expect(importThemeCode(base, 'nope')).toEqual({ ok: false, reason: 'BAD_CODE' });
  });
});

describe('uniqueThemeName', () => {
  it('counts up and respects the length limit', () => {
    expect(uniqueThemeName(base, 'Fresh')).toBe('Fresh');
    const long = 'x'.repeat(40);
    const s = { ...base, customThemes: [{ ...mine, name: long }] };
    const name = uniqueThemeName(s, long);
    expect(name).toHaveLength(40);
    expect(name.endsWith(' 2')).toBe(true);
  });
});

describe('select and delete', () => {
  const s = { ...base, customThemes: [mine], themeName: 'Mine' };

  it('ignores unknown names', () => {
    expect(selectTheme(s, 'Nope')).toBe(s);
    expect(selectTheme(s, 'Sepia').themeName).toBe('Sepia');
  });

  it('deleting the selected theme falls back to Light; built-ins stay', () => {
    expect(deleteCustomTheme(s, 'Mine')).toEqual({ ...base, themeName: 'Light' });
    expect(deleteCustomTheme(s, 'Dark')).toBe(s);
    expect(deleteCustomTheme({ ...s, themeName: 'Sepia' }, 'Mine').themeName).toBe('Sepia');
  });
});
