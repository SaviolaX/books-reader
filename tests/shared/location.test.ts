import { describe, expect, it } from 'vitest';
import { deserializeLocation, parseLocation, serializeLocation } from '@shared/pure/location';
import type { Location } from '@shared/types';

describe('Location serialization', () => {
  it.each<Location>([
    { kind: 'cfi', cfi: 'epubcfi(/6/4!/4/2/1:0)' },
    { kind: 'pdf', page: 3, fraction: 0.25 },
    { kind: 'pdf', page: 1, fraction: 0 },
  ])('round-trips %j', (loc) => {
    expect(deserializeLocation(serializeLocation(loc))).toEqual(loc);
  });

  it.each([
    null,
    undefined,
    42,
    'epubcfi(/6/4)',
    {},
    { kind: 'cfi' },
    { kind: 'cfi', cfi: 'not a cfi' },
    { kind: 'cfi', cfi: 5 },
    { kind: 'pdf', page: 0, fraction: 0 },
    { kind: 'pdf', page: 1.5, fraction: 0 },
    { kind: 'pdf', page: 1, fraction: 2 },
    { kind: 'pdf', page: 1, fraction: Number.NaN },
    { kind: 'pdf', page: '1', fraction: 0 },
    { kind: 'offset', value: 10 },
  ])('rejects malformed %j', (value) => {
    expect(parseLocation(value)).toBeNull();
  });

  it('never throws on invalid JSON', () => {
    expect(deserializeLocation('{oops')).toBeNull();
    expect(deserializeLocation('')).toBeNull();
  });
});
