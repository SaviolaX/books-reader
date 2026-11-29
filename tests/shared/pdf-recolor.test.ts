import { describe, expect, it } from 'vitest';
import { recolorMap } from '@shared/pure/pdf-recolor';

describe('recolorMap', () => {
  it('is the identity for black on white', () => {
    expect(recolorMap('#ffffff', '#000000')?.r).toEqual({ slope: 1, intercept: 0 });
  });

  it('inverts for white on black', () => {
    expect(recolorMap('#000', '#ffffff')?.g).toEqual({ slope: -1, intercept: 1 });
  });

  it('sends white to the background and black to the text color', () => {
    const m = recolorMap('#f4ecd8', '#5b4636');
    expect(m).not.toBeNull();
    if (m) {
      expect(m.r.intercept + m.r.slope).toBeCloseTo(0xf4 / 255, 9);
      expect(m.r.intercept).toBeCloseTo(0x5b / 255, 9);
    }
  });

  it('rejects bad colors', () => {
    expect(recolorMap('red', '#000')).toBeNull();
  });
});
