import { describe, expect, it } from 'vitest';
import { decodeThemeCode, encodeThemeCode } from '@shared/pure/theme-code';
import type { Theme } from '@shared/types';

const theme: Theme = { name: 'Тёмная ночь ☾', bg: '#101820', fg: '#e0d8c8' };
const urlSafe = (s: string): string => s.replaceAll('+', '-').replaceAll('/', '_');

describe('theme codes', () => {
  it('round-trips, including non-ASCII names', () => {
    const code = encodeThemeCode(theme);
    expect(code.startsWith('EBR1:')).toBe(true);
    expect(code).not.toMatch(/[+/]/);
    expect(decodeThemeCode(code)).toEqual(theme);
  });

  it('accepts padded and unpadded base64url, and surrounding whitespace', () => {
    const json = JSON.stringify({ name: 'AB', bg: '#ffffff', fg: '#000000' });
    const padded = `EBR1:${urlSafe(btoa(json))}`;
    expect(padded).toContain('=');
    const expected = { name: 'AB', bg: '#ffffff', fg: '#000000' };
    expect(decodeThemeCode(padded)).toEqual(expected);
    expect(decodeThemeCode(` ${padded.replaceAll('=', '')}\n`)).toEqual(expected);
  });

  const encode = (value: unknown): string => `EBR1:${urlSafe(btoa(JSON.stringify(value)))}`;

  it.each([
    '',
    'EBR1:',
    'EBR1:***',
    'EBR2:e30=',
    'hello',
    `EBR1:${'A'.repeat(3000)}`,
    encode([]),
    encode({ name: 'x', bg: 'nope', fg: '#000' }),
    encode({ name: '', bg: '#fff', fg: '#000' }),
  ])('rejects %j without throwing', (code) => {
    expect(decodeThemeCode(code)).toBeNull();
  });
});
