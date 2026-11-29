import { describe, expect, it, vi } from 'vitest';
import { FoliateBookView } from '@renderer/engine/foliate/FoliateBookView';
import { createBookView } from '@renderer/engine/registry';

vi.mock('@renderer/engine/foliate/FoliateBookView', () => ({
  FoliateBookView: class FoliateBookView {
    constructor(readonly container: HTMLElement) {}
  },
}));

const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
const fb2Xml = new TextEncoder().encode('<?xml version="1.0"?><FictionBook/>');
const container = new EventTarget() as HTMLElement;

describe('createBookView', () => {
  it.each([
    ['book.epub', zip],
    ['book.fb2', fb2Xml],
    ['book.fb2.zip', zip],
    ['book.fbz', zip],
    ['book.FB2', fb2Xml],
    ['book.FB2.ZIP', zip],
    ['book.FBZ', zip],
  ])('routes %s to foliate-js', async (name, bytes) => {
    const view = await createBookView(new File([bytes], name), container);
    expect(view).toBeInstanceOf(FoliateBookView);
  });

  it.each([
    ['book.epub', fb2Xml],
    ['book.fb2', zip],
    ['book.fb2.zip', fb2Xml],
    ['book.fbz', fb2Xml],
  ])('rejects a container mismatch for %s', async (name, bytes) => {
    await expect(createBookView(new File([bytes], name), container)).rejects.toMatchObject({
      code: 'FORMAT_MISMATCH',
    });
  });

  it('keeps PDF explicitly unsupported for now', async () => {
    await expect(
      createBookView(new File(['%PDF-1.7'], 'book.pdf'), container),
    ).rejects.toMatchObject({ code: 'NOT_YET_SUPPORTED' });
  });
});
