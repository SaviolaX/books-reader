/** A book's identity: the SHA-256 of its file bytes as 64 lowercase hex characters. */
export type BookId = string;

const BOOK_ID_PATTERN = /^[0-9a-f]{64}$/;

/** Also what keeps untrusted ids from becoming file paths (no separators, no dots). */
export function isBookId(value: unknown): value is BookId {
  return typeof value === 'string' && BOOK_ID_PATTERN.test(value);
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Full SHA-256 of the file. Never change this scheme without a migration (CLAUDE.md §4.6).
 * Uses the Web Crypto global, which exists in the renderer and in Node.
 */
export async function computeBookId(bytes: ArrayBuffer): Promise<BookId> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return toHex(new Uint8Array(digest));
}
