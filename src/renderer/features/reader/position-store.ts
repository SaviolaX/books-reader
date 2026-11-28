import { deserializeLocation, serializeLocation } from '@shared/pure/location';
import type { Location } from '@shared/types';

// TEMPORARY (task 2): positions live in the renderer's localStorage, keyed by name + size.
// Task 3 replaces this with per-book files keyed by content hash; do not build on it.
const keyOf = (file: File): string => `ebr.position:${file.name}:${String(file.size)}`;

export function loadPosition(file: File): Location | null {
  try {
    const text = localStorage.getItem(keyOf(file));
    return text === null ? null : deserializeLocation(text);
  } catch {
    return null;
  }
}

export function savePosition(file: File, location: Location): void {
  try {
    localStorage.setItem(keyOf(file), serializeLocation(location));
  } catch {
    // Storage may be unavailable or full; losing a position is not worth an error.
  }
}
