import type { Location } from '../types';

/** Validates untrusted data (a stored file, IPC) and returns a `Location`, or `null` if malformed. */
export function parseLocation(value: unknown): Location | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;

  if (v['kind'] === 'cfi') {
    const cfi = v['cfi'];
    return typeof cfi === 'string' && cfi.startsWith('epubcfi(') ? { kind: 'cfi', cfi } : null;
  }

  if (v['kind'] === 'pdf') {
    const { page, fraction } = v;
    if (typeof page !== 'number' || typeof fraction !== 'number') return null;
    if (!Number.isInteger(page) || page < 1) return null;
    if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) return null;
    return { kind: 'pdf', page, fraction };
  }

  return null;
}

export function serializeLocation(location: Location): string {
  return JSON.stringify(location);
}

/** Inverse of `serializeLocation`; never throws on bad input. */
export function deserializeLocation(text: string): Location | null {
  try {
    return parseLocation(JSON.parse(text));
  } catch {
    return null;
  }
}
