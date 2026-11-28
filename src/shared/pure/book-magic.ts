/** True if the bytes start with a ZIP local-file header (EPUB, FB2.zip, FBZ). */
export function hasZipMagic(head: Uint8Array): boolean {
  return head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
}

/** True if the bytes start with `%PDF-`. */
export function hasPdfMagic(head: Uint8Array): boolean {
  return (
    head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46 && head[4] === 0x2d
  );
}
