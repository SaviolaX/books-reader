import { describe, expect, it } from 'vitest';
import { normalizeHexColor, relativeLuminance } from '@shared/pure/color';
import { BUILT_IN_THEMES, parseTheme, themeGroup } from '@shared/pure/themes';

describe('colors', () => {
  it.each([
    ['#FFF', '#ffffff'],
    ['#AbCdEf', '#abcdef'],
    ['  #000  ', '#000000'],
  ])('normalizes %j', (input, expected) => {
    expect(normalizeHexColor(input)).toBe(expected);
  });

  it.each(['', 'fff', '#ff', '#fffff', '#ggg', 'red', 5, null, undefined])('rejects %j', (v) => {
    expect(normalizeHexColor(v)).toBeNull();
  });

  it('orders luminance', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5);
  });
});

describe('built-in themes', () => {
  it('are nine, with unique names and valid colors', () => {
    expect(BUILT_IN_THEMES).toHaveLength(9);
    expect(new Set(BUILT_IN_THEMES.map((t) => t.name)).size).toBe(9);
    for (const theme of BUILT_IN_THEMES) expect(parseTheme(theme)).toEqual(theme);
  });

  it('split into five light and four dark', () => {
    const groups = BUILT_IN_THEMES.map(themeGroup);
    expect(groups.filter((g) => g === 'light')).toHaveLength(5);
    expect(groups.filter((g) => g === 'dark')).toHaveLength(4);
  });
});

describe('parseTheme', () => {
  it('trims the name and normalizes colors', () => {
    expect(parseTheme({ name: '  Mine ', bg: '#FFF', fg: '#000' })).toEqual({
      name: 'Mine',
      bg: '#ffffff',
      fg: '#000000',
    });
  });

  it.each([
    null,
    'x',
    [],
    {},
    { name: '', bg: '#fff', fg: '#000' },
    { name: '   ', bg: '#fff', fg: '#000' },
    { name: 'x'.repeat(41), bg: '#fff', fg: '#000' },
    { name: 'x', bg: 'white', fg: '#000' },
    { name: 'x', bg: '#fff' },
    { name: 5, bg: '#fff', fg: '#000' },
  ])('rejects %j', (value) => {
    expect(parseTheme(value)).toBeNull();
  });
});
