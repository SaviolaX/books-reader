import { describe, expect, it, vi } from 'vitest';
import { FoliateBookView } from '@renderer/engine/foliate/FoliateBookView';
import { PdfBookView } from '@renderer/engine/pdf/PdfBookView';
import { createBookView } from '@renderer/engine/registry';

vi.mock('@renderer/engine/foliate/FoliateBookView', () => ({
  FoliateBookView: class FoliateBookView {
    constructor(readonly container: HTMLElement) {}
  },
}));

vi.mock('@renderer/engine/pdf/PdfBookView', () => ({
  PdfBookView: class PdfBookView {
    constructor(readonly container: HTMLElement) {}
  },
}));

const pdf = new TextEncoder().encode('%PDF-1.7');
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

  it('routes a PDF to the pdf.js view', async () => {
    const view = await createBookView(new File([pdf], 'book.pdf'), container);
    expect(view).toBeInstanceOf(PdfBookView);
  });

  it.each([
    ['book.pdf', zip],
    ['book.pdf', fb2Xml],
    ['book.epub', pdf],
  ])('rejects a signature mismatch for %s', async (name, bytes) => {
    await expect(createBookView(new File([bytes], name), container)).rejects.toMatchObject({
      code: 'FORMAT_MISMATCH',
    });
  });
});
