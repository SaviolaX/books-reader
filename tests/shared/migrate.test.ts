import { describe, expect, it } from 'vitest';
import { migrate, type Migration } from '@shared/pure/migrate';

const addA: Migration = (d) => ({ ...d, a: 1 });
const addB: Migration = (d) => ({ ...d, b: 2 });

describe('migrate', () => {
  it('returns current data unchanged', () => {
    expect(migrate({ version: 1, x: 5 }, [])).toEqual({
      ok: true,
      data: { version: 1, x: 5 },
      migrated: false,
    });
  });

  it('runs every step from an old version and sets the version', () => {
    expect(migrate({ version: 1 }, [addA, addB])).toEqual({
      ok: true,
      data: { version: 3, a: 1, b: 2 },
      migrated: true,
    });
  });

  it('runs only the steps that are still missing', () => {
    expect(migrate({ version: 2, a: 9 }, [addA, addB])).toEqual({
      ok: true,
      data: { version: 3, a: 9, b: 2 },
      migrated: true,
    });
  });

  it('refuses data written by a newer app', () => {
    expect(migrate({ version: 4 }, [addA, addB])).toEqual({ ok: false, reason: 'TOO_NEW' });
  });

  it.each([{}, { version: 0 }, { version: 1.5 }, { version: '1' }, { version: null }])(
    'rejects a bad version %j',
    (value) => {
      expect(migrate(value, [])).toEqual({ ok: false, reason: 'BAD_VERSION' });
    },
  );

  it.each([null, undefined, 5, 'x', []])('rejects non-object %j', (value) => {
    expect(migrate(value, [])).toEqual({ ok: false, reason: 'NOT_AN_OBJECT' });
  });

  it('reports a failing step instead of throwing', () => {
    const boom: Migration = () => {
      throw new Error('boom');
    };
    expect(migrate({ version: 1 }, [boom])).toEqual({ ok: false, reason: 'MIGRATION_FAILED' });
  });
});
