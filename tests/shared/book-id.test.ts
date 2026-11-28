import { describe, expect, it } from 'vitest';
import { computeBookId, isBookId, toHex } from '@shared/pure/book-id';
import { makeSampleEpub } from '../helpers/make-epub';

const idOfText = (text: string): Promise<string> =>
  computeBookId(new TextEncoder().encode(text).slice().buffer);

describe('computeBookId', () => {
  it('is the standard SHA-256 in lowercase hex', async () => {
    expect(await idOfText('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(await idOfText('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });

  it('is stable for the same bytes and differs for different books', async () => {
    const a = await computeBookId(makeSampleEpub().slice().buffer);
    const again = await computeBookId(makeSampleEpub().slice().buffer);
    const other = await computeBookId(makeSampleEpub({ paragraphs: 5 }).slice().buffer);
    expect(a).toBe(again);
    expect(a).not.toBe(other);
    expect(isBookId(a)).toBe(true);
  });
});

describe('isBookId', () => {
  it('accepts exactly 64 lowercase hex characters', () => {
    expect(isBookId('a'.repeat(64))).toBe(true);
    expect(isBookId('0123456789abcdef'.repeat(4))).toBe(true);
  });

  it.each([
    '',
    'a'.repeat(63),
    'a'.repeat(65),
    'A'.repeat(64),
    '../'.concat('a'.repeat(61)),
    `${'a'.repeat(63)}/`,
    `${'a'.repeat(60)}.json`,
    42,
    null,
    undefined,
  ])('rejects %j', (value) => {
    expect(isBookId(value)).toBe(false);
  });
});

describe('toHex', () => {
  it('pads single digits', () => {
    expect(toHex(new Uint8Array([0, 1, 15, 16, 255]))).toBe('00010f10ff');
  });
});
