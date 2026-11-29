import { describe, expect, it } from 'vitest';
import { resolveAppearance } from '@shared/pure/appearance';
import { migrate } from '@shared/pure/migrate';
import { SETTINGS_MIGRATIONS, defaultSettings, parseSettings } from '@shared/pure/settings';
import { LIGHT_THEME, findTheme, sanitizeCustomThemes } from '@shared/pure/themes';
import { defaultTypography } from '@shared/pure/typography';

const mine = { name: 'Mine', bg: '#102030', fg: '#eeeeee' };

describe('settings v2', () => {
  it('upgrades a version 1 file to the defaults', () => {
    const r = migrate({ version: 1 }, SETTINGS_MIGRATIONS);
    expect(r.ok && parseSettings(r.data)).toEqual(defaultSettings());
  });

  it('fills missing fields and keeps good ones', () => {
    expect(parseSettings({ version: 2, themeName: 'Dark' })).toEqual({
      ...defaultSettings(),
      themeName: 'Dark',
    });
    expect(parseSettings({ version: 2, overrideMode: 'basic' })).toMatchObject({
      overrideMode: 'basic',
    });
  });

  it('falls back field by field on bad data', () => {
    const parsed = parseSettings({
      version: 2,
      themeName: 'Nope',
      customThemes: 'x',
      typography: { fontSize: 9999 },
      overrideMode: 'wild',
    });
    expect(parsed).toEqual({
      ...defaultSettings(),
      typography: { ...defaultTypography(), fontSize: 300 },
    });
  });

  it('accepts a custom theme as the selected one', () => {
    expect(parseSettings({ version: 2, themeName: 'Mine', customThemes: [mine] })?.themeName).toBe(
      'Mine',
    );
  });
});

describe('custom themes', () => {
  it('drops invalid ones, duplicates and names of built-in themes', () => {
    const list = sanitizeCustomThemes([
      mine,
      { ...mine, name: 'mine' },
      { ...mine, name: 'Dark' },
      { name: 'Broken', bg: 'x', fg: '#000' },
      null,
    ]);
    expect(list).toEqual([mine]);
  });

  it('limits the count', () => {
    const many = Array.from({ length: 80 }, (_, i) => ({ ...mine, name: `T${String(i)}` }));
    expect(sanitizeCustomThemes(many)).toHaveLength(50);
  });

  it('findTheme looks in both lists', () => {
    expect(findTheme('Mine', [mine])).toEqual(mine);
    expect(findTheme('Sepia', [])?.name).toBe('Sepia');
    expect(findTheme('Nope', [mine])).toBeNull();
  });
});

describe('resolveAppearance', () => {
  it('uses the selected theme, or Light if it is gone', () => {
    const s = { ...defaultSettings(), customThemes: [mine], themeName: 'Mine' };
    expect(resolveAppearance(s).theme).toEqual(mine);
    expect(resolveAppearance({ ...s, themeName: 'Gone' }).theme).toEqual(LIGHT_THEME);
  });
});
