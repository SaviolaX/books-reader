import { describe, expect, it } from 'vitest';
import {
  canonicalizeSupportedExtension,
  getSupportedExtension,
  isSupportedFileName,
} from '@shared/pure/formats';

describe('getSupportedExtension', () => {
  it.each([
    ['book.epub', '.epub'],
    ['Book.EPUB', '.epub'],
    ['novel.fb2', '.fb2'],
    ['novel.fb2.zip', '.fb2.zip'],
    ['NOVEL.FB2.ZIP', '.fb2.zip'],
    ['novel.fbz', '.fbz'],
    ['scan.pdf', '.pdf'],
    ['my.book.v2.epub', '.epub'],
  ])('%s -> %s', (name, ext) => {
    expect(getSupportedExtension(name)).toBe(ext);
  });

  it.each(['notes.txt', 'archive.zip', 'epub', '.epub', '.pdf', 'book.epub.exe', 'book.pdf '])(
    'rejects %j',
    (name) => {
      expect(getSupportedExtension(name)).toBeNull();
      expect(isSupportedFileName(name)).toBe(false);
    },
  );
});

describe('canonicalizeSupportedExtension', () => {
  it.each([
    ['Novel.FB2', 'Novel.fb2'],
    ['Novel.FB2.ZIP', 'Novel.fb2.zip'],
    ['Novel.FBZ', 'Novel.fbz'],
    ['Novel.EPUB', 'Novel.epub'],
    ['notes.TXT', 'notes.TXT'],
  ])('normalizes %s to %s', (name, expected) => {
    expect(canonicalizeSupportedExtension(name)).toBe(expected);
  });
});
