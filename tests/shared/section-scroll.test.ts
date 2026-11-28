import { describe, expect, it } from 'vitest';
import { createEdgeGate } from '@shared/pure/section-scroll';

const middle = { atStart: false, atEnd: false };
const end = { atStart: false, atEnd: true };
const start = { atStart: true, atEnd: false };

describe('createEdgeGate', () => {
  it('ignores wheel in the middle of a section', () => {
    const gate = createEdgeGate();
    expect(gate.push(500, middle, 0)).toBeNull();
    expect(gate.push(-500, middle, 10)).toBeNull();
  });

  it('does not jump on a single small tick at the end', () => {
    const gate = createEdgeGate();
    expect(gate.push(100, end, 0)).toBeNull();
  });

  it('goes next after enough sustained push at the end', () => {
    const gate = createEdgeGate();
    expect(gate.push(100, end, 0)).toBeNull();
    expect(gate.push(100, end, 50)).toBe('next');
  });

  it('goes prev after enough sustained upward push at the start', () => {
    const gate = createEdgeGate();
    expect(gate.push(-100, start, 0)).toBeNull();
    expect(gate.push(-100, start, 50)).toBe('prev');
  });

  it('forgets a slow push (events further apart than the window)', () => {
    const gate = createEdgeGate();
    expect(gate.push(100, end, 0)).toBeNull();
    expect(gate.push(100, end, 1000)).toBeNull();
  });

  it('is blocked right after a crossing (cooldown), then works again', () => {
    const gate = createEdgeGate();
    gate.push(200, end, 0);
    expect(gate.push(200, end, 100)).toBeNull();
    expect(gate.push(200, end, 700)).toBe('next');
  });

  it('resets when the user scrolls away from the edge', () => {
    const gate = createEdgeGate();
    gate.push(100, end, 0);
    gate.push(100, middle, 10);
    expect(gate.push(100, end, 20)).toBeNull();
  });

  it('does not cross at the end when pushing the other way', () => {
    const gate = createEdgeGate();
    expect(gate.push(-500, end, 0)).toBeNull();
  });
});
