import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { emptyBookData } from '@shared/pure/book-data';
import { defaultSettings } from '@shared/pure/settings';
import { createStorage } from '@main/services/storage';
import type { BookData } from '@shared/types';

const id = 'a'.repeat(64);
let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ebr-storage-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('book data', () => {
  it('starts empty for an unknown book', async () => {
    const r = await createStorage(dir).loadBookData(id);
    expect(r).toEqual({ ok: true, data: emptyBookData() });
  });

  it('round-trips a position, one file per book', async () => {
    const store = createStorage(dir);
    const data: BookData = {
      version: 3,
      position: { kind: 'cfi', cfi: 'epubcfi(/6/4!/4/2/1:0)' },
      notes: [{ tocId: '3', label: 'Chapter 2', text: 'A note', updatedAt: 1_700_000_000_000 }],
      bookmarks: [
        {
          id: 'b1',
          location: { kind: 'pdf', page: 3, fraction: 0.5 },
          label: 'Chapter 2',
          createdAt: 1_700_000_000_000,
        },
      ],
    };
    expect(await store.saveBookData(id, data)).toEqual({ ok: true, data: null });
    expect(await store.loadBookData(id)).toEqual({ ok: true, data });
    expect(await readdir(join(dir, 'books'))).toEqual([`${id}.json`]);
  });

  it.each(['', '../evil', 'A'.repeat(64), 'a'.repeat(63), 123, undefined])(
    'rejects the id %j and writes nothing',
    async (badId) => {
      const store = createStorage(dir);
      expect(await store.loadBookData(badId)).toMatchObject({ ok: false, code: 'INVALID_REQUEST' });
      expect(await store.saveBookData(badId, emptyBookData())).toMatchObject({
        ok: false,
        code: 'INVALID_REQUEST',
      });
      expect(await readdir(dir)).toEqual([]);
    },
  );

  it.each([
    null,
    'x',
    { version: 4, position: null },
    { version: 3, position: { kind: 'cfi', cfi: 'nope' } },
  ])('rejects the payload %j', async (payload) => {
    const r = await createStorage(dir).saveBookData(id, payload);
    expect(r).toMatchObject({ ok: false, code: 'INVALID_REQUEST' });
    expect(await readdir(dir)).toEqual([]);
  });

  it('moves a damaged book file aside and starts empty', async () => {
    await mkdir(join(dir, 'books'));
    await writeFile(join(dir, 'books', `${id}.json`), '{oops');
    expect(await createStorage(dir).loadBookData(id)).toEqual({ ok: true, data: emptyBookData() });
    expect(await readdir(join(dir, 'books'))).toEqual([`${id}.json.bad`]);
  });

  it('reports an unreadable file as READ_FAILED', async () => {
    await mkdir(join(dir, 'books', `${id}.json`), { recursive: true });
    expect(await createStorage(dir).loadBookData(id)).toMatchObject({
      ok: false,
      code: 'READ_FAILED',
    });
  });
});

describe('settings', () => {
  it('has defaults and round-trips', async () => {
    const store = createStorage(dir);
    expect(await store.loadSettings()).toEqual({ ok: true, data: defaultSettings() });
    expect(await store.saveSettings(defaultSettings())).toEqual({ ok: true, data: null });
    expect(JSON.parse(await readFile(join(dir, 'settings.json'), 'utf8'))).toEqual(
      defaultSettings(),
    );
  });

  it('upgrades a version 1 file without moving it aside', async () => {
    await writeFile(join(dir, 'settings.json'), '{"version":1}');
    expect(await createStorage(dir).loadSettings()).toEqual({ ok: true, data: defaultSettings() });
    expect(await readdir(dir)).toEqual(['settings.json']);
  });

  it('rejects a malformed payload', async () => {
    expect(await createStorage(dir).saveSettings({ version: 9 })).toMatchObject({
      ok: false,
      code: 'INVALID_REQUEST',
    });
  });
});
