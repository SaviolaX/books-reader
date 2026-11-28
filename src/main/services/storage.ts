import { join } from 'node:path';
import { BOOK_DATA_MIGRATIONS, emptyBookData, parseBookData } from '@shared/pure/book-data';
import { isBookId } from '@shared/pure/book-id';
import { fail, ok } from '@shared/pure/result';
import { SETTINGS_MIGRATIONS, defaultSettings, parseSettings } from '@shared/pure/settings';
import type { BookData, Result, Settings } from '@shared/types';
import { loadVersioned, writeJsonAtomic, type VersionedSpec } from './json-store';

const bookDataSpec: VersionedSpec<BookData> = {
  migrations: BOOK_DATA_MIGRATIONS,
  parse: parseBookData,
  defaults: emptyBookData,
};

const settingsSpec: VersionedSpec<Settings> = {
  migrations: SETTINGS_MIGRATIONS,
  parse: parseSettings,
  defaults: defaultSettings,
};

async function load<T>(filePath: string, spec: VersionedSpec<T>): Promise<Result<T>> {
  try {
    return ok(await loadVersioned(filePath, spec));
  } catch (e) {
    console.error('Could not read', filePath, e);
    return fail('READ_FAILED', 'Could not read the stored data.');
  }
}

async function save(filePath: string, value: unknown): Promise<Result<null>> {
  try {
    await writeJsonAtomic(filePath, value);
    return ok(null);
  } catch (e) {
    console.error('Could not write', filePath, e);
    return fail('INTERNAL', 'Could not save the data.');
  }
}

/**
 * Settings and per-book data under `rootDir` (the app's userData folder). No Electron imports.
 * Arguments are `unknown` because they come from the renderer, which is untrusted.
 */
export function createStorage(rootDir: string) {
  const bookPath = (id: string): string => join(rootDir, 'books', `${id}.json`);
  const settingsPath = join(rootDir, 'settings.json');

  return {
    loadBookData(id: unknown): Promise<Result<BookData>> {
      if (!isBookId(id)) return Promise.resolve(fail('INVALID_REQUEST', 'Invalid book id.'));
      return load(bookPath(id), bookDataSpec);
    },

    saveBookData(id: unknown, data: unknown): Promise<Result<null>> {
      if (!isBookId(id)) return Promise.resolve(fail('INVALID_REQUEST', 'Invalid book id.'));
      const parsed = parseBookData(data);
      if (parsed === null) return Promise.resolve(fail('INVALID_REQUEST', 'Invalid book data.'));
      return save(bookPath(id), parsed);
    },

    loadSettings(): Promise<Result<Settings>> {
      return load(settingsPath, settingsSpec);
    },

    saveSettings(settings: unknown): Promise<Result<null>> {
      const parsed = parseSettings(settings);
      if (parsed === null) return Promise.resolve(fail('INVALID_REQUEST', 'Invalid settings.'));
      return save(settingsPath, parsed);
    },
  };
}

export type Storage = ReturnType<typeof createStorage>;
