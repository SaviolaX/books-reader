import { hasZipMagic } from '@shared/pure/book-magic';
import { getSupportedExtension } from '@shared/pure/formats';
import type { BookView } from './BookView';
import { FoliateBookView } from './foliate/FoliateBookView';

export type EngineErrorCode = 'NOT_YET_SUPPORTED' | 'FORMAT_MISMATCH' | 'UNSUPPORTED';

export class EngineError extends Error {
  constructor(
    readonly code: EngineErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'EngineError';
  }
}

/** Picks the engine by extension, checking the container signature where one is defined. */
export async function createBookView(file: File, container: HTMLElement): Promise<BookView> {
  const ext = getSupportedExtension(file.name);
  if (ext === null) throw new EngineError('UNSUPPORTED', `Unsupported file type: ${file.name}`);

  if (ext === '.pdf') {
    throw new EngineError('NOT_YET_SUPPORTED', `${ext} files are not supported yet.`);
  }

  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const isZip = hasZipMagic(head);
  const expectsZip = ext !== '.fb2';
  if (isZip !== expectsZip) {
    const expected = expectsZip ? 'a ZIP archive' : 'plain FB2 XML, not a ZIP archive';
    throw new EngineError(
      'FORMAT_MISMATCH',
      `${file.name} does not match its ${ext} extension (expected ${expected}).`,
    );
  }

  return new FoliateBookView(container);
}
