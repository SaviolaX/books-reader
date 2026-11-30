import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createStorage } from '@main/services/storage';

const id = 'a'.repeat(64);
let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ebr-storage-v1-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('book data written by the previous version', () => {
  it('reads a version 1 file with its position, empty bookmarks, and no .bad file', async () => {
    const position = { kind: 'cfi', cfi: 'epubcfi(/6/4!/4/2/1:0)' };
    await mkdir(join(dir, 'books'));
    await writeFile(join(dir, 'books', `${id}.json`), JSON.stringify({ version: 1, position }));
    expect(await createStorage(dir).loadBookData(id)).toEqual({
      ok: true,
      data: { version: 3, position, bookmarks: [], notes: [] },
    });
    expect(await readdir(join(dir, 'books'))).toEqual([`${id}.json`]);
  });
});
