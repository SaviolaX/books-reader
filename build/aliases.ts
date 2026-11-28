import { resolve } from 'node:path';

// npm scripts always run from the project root.
const root = process.cwd();

/** Single definition of the path aliases for electron-vite and Vitest. Keep in sync with tsconfig. */
export const aliases = {
  '@shared': resolve(root, 'src/shared'),
  '@main': resolve(root, 'src/main'),
  '@renderer': resolve(root, 'src/renderer'),
};
