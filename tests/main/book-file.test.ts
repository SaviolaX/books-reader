import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readBookFile } from '@main/services/book-file';

let dir: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ebr-'));
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('readBookFile', () => {
  it('reads a supported file into an ArrayBuffer', async () => {
    const p = join(dir, 'a.epub');
    await writeFile(p, Buffer.from([1, 2, 3, 4]));
    const r = await readBookFile(p);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.name).toBe('a.epub');
      expect(new Uint8Array(r.data.bytes)).toEqual(new Uint8Array([1, 2, 3, 4]));
    }
  });

  it('rejects an unsupported extension without touching the disk', async () => {
    const r = await readBookFile(join(dir, 'nope.txt'));
    expect(r).toMatchObject({ ok: false, code: 'UNSUPPORTED_FORMAT' });
  });

  it('reports a missing file', async () => {
    const r = await readBookFile(join(dir, 'missing.pdf'));
    expect(r).toMatchObject({ ok: false, code: 'FILE_NOT_FOUND' });
  });

  it('rejects a directory named like a book', async () => {
    const { mkdir } = await import('node:fs/promises');
    const p = join(dir, 'folder.epub');
    await mkdir(p);
    const r = await readBookFile(p);
    expect(r).toMatchObject({ ok: false, code: 'READ_FAILED' });
  });
});
