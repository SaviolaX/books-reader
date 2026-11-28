import { describe, expect, it } from 'vitest';
import { fail, ok } from '@shared/pure/result';

describe('Result helpers', () => {
  it('ok wraps data', () => {
    expect(ok(5)).toEqual({ ok: true, data: 5 });
  });

  it('fail is serializable (survives structured clone)', () => {
    const r = fail('FILE_NOT_FOUND', 'gone');
    expect(structuredClone(r)).toEqual({ ok: false, code: 'FILE_NOT_FOUND', message: 'gone' });
  });
});
