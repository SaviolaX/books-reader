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

/**
 * Picks the engine by file extension, confirmed by the file's first bytes.
 * FB2 (task 5) and PDF (task 6) are not wired yet and say so instead of failing obscurely.
 */
export async function createBookView(file: File, container: HTMLElement): Promise<BookView> {
  const ext = getSupportedExtension(file.name);
  if (ext === null) throw new EngineError('UNSUPPORTED', `Unsupported file type: ${file.name}`);

  if (ext === '.epub') {
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    if (!hasZipMagic(head)) {
      throw new EngineError(
        'FORMAT_MISMATCH',
        `${file.name} is not a valid EPUB (not a ZIP archive).`,
      );
    }
    return new FoliateBookView(container);
  }

  throw new EngineError('NOT_YET_SUPPORTED', `${ext} files are not supported yet.`);
}
