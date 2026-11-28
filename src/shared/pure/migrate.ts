/** Turns data of version `n` into data of version `n + 1`. The caller of `migrate` sets `version`. */
export type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

export type MigrateFailure = 'NOT_AN_OBJECT' | 'BAD_VERSION' | 'TOO_NEW' | 'MIGRATION_FAILED';

export type MigrateResult =
  | { ok: true; data: Record<string, unknown>; migrated: boolean }
  | { ok: false; reason: MigrateFailure };

/**
 * Brings stored data up to the current version. `migrations[i]` turns version `i + 1` into
 * `i + 2`, so the current version is `migrations.length + 1`. Never throws.
 */
export function migrate(raw: unknown, migrations: readonly Migration[]): MigrateResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: 'NOT_AN_OBJECT' };
  }
  const current = migrations.length + 1;
  let data = raw as Record<string, unknown>;
  const stored = data['version'];
  if (typeof stored !== 'number' || !Number.isInteger(stored) || stored < 1) {
    return { ok: false, reason: 'BAD_VERSION' };
  }
  if (stored > current) return { ok: false, reason: 'TOO_NEW' };

  try {
    for (let version = stored; version < current; version++) {
      const step = migrations[version - 1];
      if (!step) return { ok: false, reason: 'BAD_VERSION' };
      data = { ...step(data), version: version + 1 };
    }
  } catch {
    return { ok: false, reason: 'MIGRATION_FAILED' };
  }
  return { ok: true, data, migrated: stored < current };
}
