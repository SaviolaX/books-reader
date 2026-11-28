import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  loadVersioned,
  readJsonFile,
  whenWritesSettled,
  writeJsonAtomic,
  type VersionedSpec,
} from '@main/services/json-store';

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ebr-store-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('writeJsonAtomic', () => {
  it('creates missing folders and leaves no temp files', async () => {
    const file = join(dir, 'a', 'b.json');
    await writeJsonAtomic(file, { x: 1 });
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({ x: 1 });
    expect(await readdir(join(dir, 'a'))).toEqual(['b.json']);
  });

  it('keeps concurrent writes in order, last one wins', async () => {
    const file = join(dir, 'c.json');
    await Promise.all(Array.from({ length: 25 }, (_, i) => writeJsonAtomic(file, { n: i })));
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({ n: 24 });
    expect(await readdir(dir)).toEqual(['c.json']);
  });

  it('whenWritesSettled waits for pending writes', async () => {
    const file = join(dir, 'd.json');
    void writeJsonAtomic(file, { done: true });
    await whenWritesSettled();
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({ done: true });
  });
});

describe('readJsonFile', () => {
  it('tells missing, ok and damaged apart', async () => {
    expect(await readJsonFile(join(dir, 'nope.json'))).toEqual({ kind: 'missing' });

    await writeFile(join(dir, 'ok.json'), '{"a":1}');
    expect(await readJsonFile(join(dir, 'ok.json'))).toEqual({ kind: 'ok', value: { a: 1 } });

    await writeFile(join(dir, 'bad.json'), '{oops');
    expect(await readJsonFile(join(dir, 'bad.json'))).toEqual({ kind: 'damaged' });

    await writeFile(join(dir, 'empty.json'), '');
    expect(await readJsonFile(join(dir, 'empty.json'))).toEqual({ kind: 'damaged' });
  });
});

interface Doc {
  version: 2;
  a: number;
  b: number;
}

const spec: VersionedSpec<Doc> = {
  migrations: [(d) => ({ ...d, b: 2 })],
  parse: (v) => {
    if (typeof v !== 'object' || v === null) return null;
    const o = v as Record<string, unknown>;
    return o['version'] === 2 && typeof o['a'] === 'number' && typeof o['b'] === 'number'
      ? { version: 2, a: o['a'], b: o['b'] }
      : null;
  },
  defaults: () => ({ version: 2, a: 0, b: 0 }),
};

describe('loadVersioned', () => {
  it('returns defaults for a missing file', async () => {
    expect(await loadVersioned(join(dir, 'x.json'), spec)).toEqual({ version: 2, a: 0, b: 0 });
  });

  it('reads current data and migrates old data', async () => {
    await writeFile(join(dir, 'cur.json'), '{"version":2,"a":7,"b":8}');
    expect(await loadVersioned(join(dir, 'cur.json'), spec)).toEqual({ version: 2, a: 7, b: 8 });

    await writeFile(join(dir, 'old.json'), '{"version":1,"a":5}');
    expect(await loadVersioned(join(dir, 'old.json'), spec)).toEqual({ version: 2, a: 5, b: 2 });
  });

  it.each([
    ['invalid JSON', '{oops'],
    ['an empty file', ''],
    ['a newer version', '{"version":3,"a":1,"b":1}'],
    ['a missing version', '{"a":1,"b":1}'],
    ['invalid fields', '{"version":2,"a":"x","b":1}'],
  ])('moves %s aside and returns defaults', async (_name, content) => {
    const file = join(dir, 'broken.json');
    await writeFile(file, content);
    expect(await loadVersioned(file, spec)).toEqual({ version: 2, a: 0, b: 0 });
    expect((await readdir(dir)).sort()).toEqual(['broken.json.bad']);
    expect(await readFile(`${file}.bad`, 'utf8')).toBe(content);
  });

  it('replaces an older .bad file', async () => {
    const file = join(dir, 'twice.json');
    await writeFile(file, '{first');
    await loadVersioned(file, spec);
    await writeFile(file, '{second');
    await loadVersioned(file, spec);
    expect(await readFile(`${file}.bad`, 'utf8')).toBe('{second');
  });

  it('throws for other I/O errors instead of destroying data', async () => {
    const file = join(dir, 'folder.json');
    await mkdir(file);
    await expect(loadVersioned(file, spec)).rejects.toThrow();
  });
});
