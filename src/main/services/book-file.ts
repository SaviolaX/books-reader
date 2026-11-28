import { readFile, stat } from 'node:fs/promises';
import { basename } from 'node:path';
import { MAX_BOOK_BYTES, isSupportedFileName } from '@shared/pure/formats';
import { fail, ok } from '@shared/pure/result';
import type { OpenedBook, Result } from '@shared/types';

function errorCode(e: unknown): string | undefined {
  return typeof e === 'object' && e !== null && 'code' in e && typeof e.code === 'string'
    ? e.code
    : undefined;
}

/** Reads a book file into memory. No Electron imports: testable on its own. */
export async function readBookFile(filePath: string): Promise<Result<OpenedBook>> {
  const name = basename(filePath);
  if (!isSupportedFileName(name)) {
    return fail('UNSUPPORTED_FORMAT', `Unsupported file type: ${name}`);
  }

  try {
    const info = await stat(filePath);
    if (!info.isFile()) return fail('READ_FAILED', `Not a file: ${name}`);
    if (info.size > MAX_BOOK_BYTES) return fail('FILE_TOO_LARGE', `File is too large: ${name}`);

    const buf = await readFile(filePath);
    const bytes = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    return ok({ name, bytes });
  } catch (e) {
    const code = errorCode(e);
    if (code === 'ENOENT') return fail('FILE_NOT_FOUND', `File not found: ${name}`);
    return fail('READ_FAILED', `Could not read: ${name}`);
  }
}
