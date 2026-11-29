import { describe, expect, it } from 'vitest';
import { buildPageToc, currentTocId, destTopY, fractionFromTop } from '@shared/pure/pdf-toc';

describe('buildPageToc', () => {
  it('groups pages by 10', () => {
    const toc = buildPageToc(25);
    expect(toc.items.map((i) => i.label)).toEqual([
      'Pages 1\u201310',
      'Pages 11\u201320',
      'Pages 21\u201325',
    ]);
    expect(toc.items[2]?.subitems).toHaveLength(5);
    expect(toc.pageOf.get(toc.items[1]?.id ?? '')).toBe(11);
  });

  it('groups long documents by 50 with unique ids', () => {
    const toc = buildPageToc(1000);
    expect(toc.items).toHaveLength(20);
    expect(toc.pageOf.size).toBe(1020);
  });

  it('handles tiny documents', () => {
    expect(buildPageToc(1).items[0]?.label).toBe('Page 1');
    expect(buildPageToc(0).items).toEqual([]);
  });
});

describe('currentTocId', () => {
  const entries = [
    { id: 'a', page: 1 },
    { id: 'b', page: 5 },
    { id: 'c', page: 5 },
    { id: 'd', page: 9 },
  ];

  it('picks the last entry not after the page; the later one wins a tie', () => {
    expect(currentTocId(entries, 4)).toBe('a');
    expect(currentTocId(entries, 5)).toBe('c');
    expect(currentTocId(entries, 100)).toBe('d');
  });

  it('is null before the first entry or with none', () => {
    expect(currentTocId([{ id: 'x', page: 3 }], 2)).toBeNull();
    expect(currentTocId([], 2)).toBeNull();
  });
});

describe('destinations', () => {
  it('reads the top of explicit destinations', () => {
    expect(destTopY([{}, { name: 'XYZ' }, 10, 700, null])).toBe(700);
    expect(destTopY([{}, { name: 'XYZ' }, null, null, null])).toBeNull();
    expect(destTopY([{}, { name: 'FitH' }, 650])).toBe(650);
    expect(destTopY([{}, { name: 'FitR' }, 1, 2, 3, 400])).toBe(400);
    expect(destTopY([{}, { name: 'Fit' }])).toBeNull();
    expect(destTopY([0])).toBeNull();
  });

  it('turns a PDF-space top into a fraction of the page', () => {
    const view = [0, 0, 612, 792];
    expect(fractionFromTop(792, view)).toBe(0);
    expect(fractionFromTop(396, view)).toBe(0.5);
    expect(fractionFromTop(null, view)).toBe(0);
    expect(fractionFromTop(-50, view)).toBe(1);
  });
});
