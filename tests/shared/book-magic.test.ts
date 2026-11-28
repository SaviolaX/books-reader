import { describe, expect, it } from 'vitest';
import { hasPdfMagic, hasZipMagic } from '@shared/pure/book-magic';
import { makeSampleEpub } from '../helpers/make-epub';

describe('magic bytes', () => {
  it('recognizes the synthetic EPUB as a zip, not a PDF', () => {
    const head = makeSampleEpub().slice(0, 8);
    expect(hasZipMagic(head)).toBe(true);
    expect(hasPdfMagic(head)).toBe(false);
  });

  it('recognizes PDF and rejects short or other data', () => {
    expect(hasPdfMagic(new TextEncoder().encode('%PDF-1.7'))).toBe(true);
    expect(hasZipMagic(new TextEncoder().encode('%PDF-1.7'))).toBe(false);
    expect(hasZipMagic(new Uint8Array([0x50, 0x4b]))).toBe(false);
    expect(hasZipMagic(new Uint8Array())).toBe(false);
  });
});
