/**
 * Steps through search hits that arrive lazily from an async iterator. `next` and `prev` wrap
 * around; `prev` before the first `next` (or at the first hit) reads all remaining hits first.
 * Calls are queued, so quick repeated Enter presses never interleave.
 */
export interface SearchCursor<T> {
  /** `null` when there are no hits at all. */
  next(): Promise<T | null>;
  prev(): Promise<T | null>;
  /** Stops the source. Hits already read stay reachable. */
  close(): Promise<void>;
}

export function createSearchCursor<T>(source: AsyncIterator<T>): SearchCursor<T> {
  const hits: T[] = [];
  let index = -1;
  let done = false;
  let chain: Promise<unknown> = Promise.resolve();

  const serial = <R>(task: () => Promise<R>): Promise<R> => {
    const run = chain.then(task);
    chain = run.catch(() => undefined);
    return run;
  };

  /** Reads one more hit from the source; `false` when there are no more. */
  async function pullOne(): Promise<boolean> {
    if (done) return false;
    try {
      const result = await source.next();
      if (result.done === true) {
        done = true;
        return false;
      }
      hits.push(result.value);
      return true;
    } catch (error) {
      done = true;
      throw error;
    }
  }

  return {
    next: () =>
      serial(async () => {
        if (index + 1 >= hits.length) await pullOne();
        if (hits.length === 0) return null;
        index = index + 1 < hits.length ? index + 1 : 0;
        return hits[index] ?? null;
      }),

    prev: () =>
      serial(async () => {
        if (index <= 0) {
          let more = true;
          while (more) more = await pullOne();
          if (hits.length === 0) return null;
          index = hits.length - 1;
        } else {
          index -= 1;
        }
        return hits[index] ?? null;
      }),

    async close() {
      done = true;
      await source.return?.();
    },
  };
}
