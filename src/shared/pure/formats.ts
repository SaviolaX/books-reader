/** Extensions the app accepts, lowercase, longest first so `.fb2.zip` wins over `.zip`. */
export const SUPPORTED_EXTENSIONS = ['.fb2.zip', '.epub', '.fbz', '.fb2', '.pdf'] as const;

export type SupportedExtension = (typeof SUPPORTED_EXTENSIONS)[number];

/** Upper bound for a book sent over IPC (bytes). Revisit in task 8. */
export const MAX_BOOK_BYTES = 512 * 1024 * 1024;

/** Returns the matching supported extension of a file name, or `null`. Case-insensitive. */
export function getSupportedExtension(fileName: string): SupportedExtension | null {
  const lower = fileName.toLowerCase();
  for (const ext of SUPPORTED_EXTENSIONS) {
    if (lower.endsWith(ext) && lower.length > ext.length) return ext;
  }
  return null;
}

/** foliate-js dispatches formats by case-sensitive suffix, so normalize only the extension. */
export function canonicalizeSupportedExtension(fileName: string): string {
  const ext = getSupportedExtension(fileName);
  return ext === null ? fileName : fileName.slice(0, -ext.length) + ext;
}

export function isSupportedFileName(fileName: string): boolean {
  return getSupportedExtension(fileName) !== null;
}
