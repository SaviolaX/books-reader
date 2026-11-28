import type { TocItem } from '../types';

/** Ids of all ancestors of `id` (outermost first); empty if `id` is top level or unknown. */
export function findAncestorIds(items: readonly TocItem[], id: string): string[] {
  for (const item of items) {
    if (item.id === id) return [];
    const inner = findAncestorIds(item.subitems, id);
    if (inner.length > 0 || item.subitems.some((s) => s.id === id || hasDescendant(s, id))) {
      return [item.id, ...inner];
    }
  }
  return [];
}

function hasDescendant(item: TocItem, id: string): boolean {
  return item.subitems.some((s) => s.id === id || hasDescendant(s, id));
}

export function findTocItem(items: readonly TocItem[], id: string): TocItem | null {
  for (const item of items) {
    if (item.id === id) return item;
    const found = findTocItem(item.subitems, id);
    if (found) return found;
  }
  return null;
}
