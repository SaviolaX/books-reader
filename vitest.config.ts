import { defineConfig } from 'vitest/config';
import { aliases } from './build/aliases';

export default defineConfig({
  resolve: { alias: aliases },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
