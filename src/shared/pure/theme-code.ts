import type { Theme } from '../types';
import { parseTheme } from './themes';

const PREFIX = 'EBR1:';
const MAX_CODE_LENGTH = 2000;

function toBase64Url(text: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_');
}

function fromBase64Url(text: string): string | null {
  try {
    const standard = text.replaceAll('-', '+').replaceAll('_', '/');
    const padded = standard.padEnd(Math.ceil(standard.length / 4) * 4, '=');
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** `EBR1:<base64url of {"name","bg","fg"}>`, padded like Python's `urlsafe_b64encode`. */
export function encodeThemeCode(theme: Theme): string {
  return PREFIX + toBase64Url(JSON.stringify({ name: theme.name, bg: theme.bg, fg: theme.fg }));
}

/** Reads a pasted code. Never throws; `null` for anything that is not a valid theme code. */
export function decodeThemeCode(code: string): Theme | null {
  const text = code.trim();
  if (text.length > MAX_CODE_LENGTH || !text.startsWith(PREFIX)) return null;
  const json = fromBase64Url(text.slice(PREFIX.length));
  if (json === null) return null;
  try {
    return parseTheme(JSON.parse(json));
  } catch {
    return null;
  }
}
