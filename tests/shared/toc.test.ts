import { describe, expect, it } from 'vitest';
import { findAncestorIds, findTocItem } from '@shared/pure/toc';
import type { TocItem } from '@shared/types';

const leaf = (id: string): TocItem => ({ id, label: `L${id}`, subitems: [] });
const toc: TocItem[] = [
  {
    id: '0',
    label: 'Part I',
    subitems: [leaf('1'), { id: '2', label: 'Ch 2', subitems: [leaf('3')] }],
  },
  leaf('4'),
];

describe('toc helpers', () => {
  it('finds ancestors outermost first', () => {
    expect(findAncestorIds(toc, '3')).toEqual(['0', '2']);
    expect(findAncestorIds(toc, '1')).toEqual(['0']);
  });

  it('returns no ancestors for top level or unknown ids', () => {
    expect(findAncestorIds(toc, '0')).toEqual([]);
    expect(findAncestorIds(toc, '4')).toEqual([]);
    expect(findAncestorIds(toc, 'nope')).toEqual([]);
  });

  it('finds items at any depth', () => {
    expect(findTocItem(toc, '3')?.label).toBe('L3');
    expect(findTocItem(toc, 'nope')).toBeNull();
  });
});
