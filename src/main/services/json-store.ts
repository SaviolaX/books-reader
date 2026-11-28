import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { dirname } from 'node:path';
import { migrate, type Migration } from '@shared/pure/migrate';

function errorCode(e: unknown): string | undefined {
  return typeof e === 'object' && e !== null && 'code' in e && typeof e.code === 'string'
    ? e.code
    : undefined;
}

// On Windows an antivirus scanner or indexer can briefly hold a file and make `rename` fail.
const RETRY_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);
const MAX_RENAME_ATTEMPTS = 5;
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function renameWithRetry(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await rename(from, to);
      return;
    } catch (e) {
      const code = errorCode(e);
      if (attempt >= MAX_RENAME_ATTEMPTS || code === undefined || !RETRY_CODES.has(code)) throw e;
      await delay(25 * attempt);
    }
  }
}

let tmpCounter = 0;

async function writeOnce(filePath: string, value: unknown): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  tmpCounter += 1;
  const tmp = `${filePath}.${String(process.pid)}.${String(tmpCounter)}.tmp`;
  try {
    const handle = await open(tmp, 'w');
    try {
      await handle.writeFile(`${JSON.stringify(value, null, 2)}\n`, 'utf8');
      await handle.sync();
    } finally {
      await handle.close();
    }
    await renameWithRetry(tmp, filePath);
  } catch (e) {
    await unlink(tmp).catch(() => undefined);
    throw e;
  }
}

// Writes to the same file run one after another, in call order, so the last call wins.
const tails = new Map<string, Promise<void>>();

/** Writes JSON atomically (temp file, fsync, rename). Creates missing folders. */
export function writeJsonAtomic(filePath: string, value: unknown): Promise<void> {
  const previous = tails.get(filePath) ?? Promise.resolve();
  const result = previous.then(() => writeOnce(filePath, value));
  const tail = result
    .catch(() => undefined)
    .then(() => {
      if (tails.get(filePath) === tail) tails.delete(filePath);
    });
  tails.set(filePath, tail);
  return result;
}

/** Resolves when every write started so far has finished (used before the app quits). */
export async function whenWritesSettled(): Promise<void> {
  while (tails.size > 0) {
    await Promise.all([...tails.values()]);
  }
}

export type JsonRead = { kind: 'missing' } | { kind: 'damaged' } | { kind: 'ok'; value: unknown };

/** A missing file and a file that is not valid JSON are results; other I/O errors are thrown. */
export async function readJsonFile(filePath: string): Promise<JsonRead> {
  let text: string;
  try {
    text = await readFile(filePath, 'utf8');
  } catch (e) {
    if (errorCode(e) === 'ENOENT') return { kind: 'missing' };
    throw e;
  }
  try {
    return { kind: 'ok', value: JSON.parse(text) as unknown };
  } catch {
    return { kind: 'damaged' };
  }
}

async function quarantine(filePath: string): Promise<void> {
  try {
    await rename(filePath, `${filePath}.bad`);
  } catch (e) {
    console.warn('Could not move a damaged file aside:', filePath, e);
  }
}

export interface VersionedSpec<T> {
  migrations: readonly Migration[];
  /** Validates migrated data; `null` means it is unusable. */
  parse: (value: unknown) => T | null;
  defaults: () => T;
}

/**
 * Reads a versioned JSON file. Missing: defaults. Damaged, too new, failing migration or failing
 * validation: the file is renamed to `<name>.bad` and defaults are returned.
 */
export async function loadVersioned<T>(filePath: string, spec: VersionedSpec<T>): Promise<T> {
  const read = await readJsonFile(filePath);
  if (read.kind === 'missing') return spec.defaults();

  if (read.kind === 'ok') {
    const migrated = migrate(read.value, spec.migrations);
    if (migrated.ok) {
      const parsed = spec.parse(migrated.data);
      if (parsed !== null) return parsed;
    }
  }

  console.warn('Stored file is unreadable and was moved aside:', filePath);
  await quarantine(filePath);
  return spec.defaults();
}
