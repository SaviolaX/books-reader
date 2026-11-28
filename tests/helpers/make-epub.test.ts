import { unzipSync, strFromU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { makeSampleEpub } from './make-epub';

describe('makeSampleEpub', () => {
  it('stores mimetype first and uncompressed, as the EPUB spec requires', () => {
    const bytes = makeSampleEpub();
    // Local file header: name starts at offset 30; compression method (2 bytes) at offset 8.
    expect(new TextDecoder().decode(bytes.slice(30, 38))).toBe('mimetype');
    expect(bytes[8]).toBe(0);
    expect(bytes[9]).toBe(0);
  });

  it('contains the required parts and can include a script', () => {
    const files = unzipSync(makeSampleEpub({ withScript: true }));
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining([
        'mimetype',
        'META-INF/container.xml',
        'OEBPS/content.opf',
        'OEBPS/nav.xhtml',
      ]),
    );
    expect(strFromU8(files['OEBPS/ch1.xhtml'] as Uint8Array)).toContain('__bookScriptRan');
    expect(strFromU8(files['OEBPS/ch2.xhtml'] as Uint8Array)).toContain('id="s21"');
  });
});
