import { describe, expect, it } from 'vitest';
import { createSearchCursor } from '@shared/pure/search-cursor';

function counted(total: number): { source: AsyncGenerator<number>; pulled: () => number } {
  let pulled = 0;
  async function* gen(): AsyncGenerator<number> {
    for (let i = 1; i <= total; i++) {
      await Promise.resolve();
      pulled += 1;
      yield i;
    }
  }
  return { source: gen(), pulled: () => pulled };
}

describe('createSearchCursor', () => {
  it('reads hits lazily, one per next()', async () => {
    const { source, pulled } = counted(5);
    const cursor = createSearchCursor(source);
    expect(await cursor.next()).toBe(1);
    expect(pulled()).toBe(1);
    expect(await cursor.next()).toBe(2);
    expect(pulled()).toBe(2);
  });

  it('wraps from the last hit to the first', async () => {
    const cursor = createSearchCursor(counted(3).source);
    expect([await cursor.next(), await cursor.next(), await cursor.next()]).toEqual([1, 2, 3]);
    expect(await cursor.next()).toBe(1);
    expect(await cursor.next()).toBe(2);
  });

  it('steps back, and wraps to the last hit from the first', async () => {
    const cursor = createSearchCursor(counted(3).source);
    await cursor.next();
    await cursor.next();
    expect(await cursor.prev()).toBe(1);
    expect(await cursor.prev()).toBe(3);
    expect(await cursor.prev()).toBe(2);
  });

  it('prev before any next goes to the last hit', async () => {
    const cursor = createSearchCursor(counted(4).source);
    expect(await cursor.prev()).toBe(4);
  });

  it('returns null without hits', async () => {
    const cursor = createSearchCursor(counted(0).source);
    expect(await cursor.next()).toBeNull();
    expect(await cursor.prev()).toBeNull();
  });

  it('keeps quick repeated calls in order', async () => {
    const cursor = createSearchCursor(counted(5).source);
    expect(await Promise.all([cursor.next(), cursor.next(), cursor.next()])).toEqual([1, 2, 3]);
  });

  it('stops reading after close()', async () => {
    const { source, pulled } = counted(5);
    const cursor = createSearchCursor(source);
    await cursor.next();
    await cursor.close();
    expect(await cursor.next()).toBe(1);
    expect(pulled()).toBe(1);
  });
});
