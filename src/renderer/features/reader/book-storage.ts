import { emptyBookData } from '@shared/pure/book-data';
import type { BookData } from '@shared/types';

/** Reading must never be blocked by a storage problem, so failures fall back to empty data. */
export async function loadBookData(id: string): Promise<BookData> {
  try {
    const result = await window.ebr.loadBookData(id);
    if (result.ok) return result.data;
    console.warn('Could not load book data:', result.code);
  } catch (error) {
    console.warn('Could not load book data', error);
  }
  return emptyBookData();
}

export async function saveBookData(id: string, data: BookData): Promise<void> {
  try {
    const result = await window.ebr.saveBookData(id, data);
    if (!result.ok) console.warn('Could not save book data:', result.code);
  } catch (error) {
    console.warn('Could not save book data', error);
  }
}
