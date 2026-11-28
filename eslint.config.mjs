import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Layer rules from CLAUDE.md §4.1. Each block lists what its layer must NOT import.
const nodeBuiltins = ['node:*', 'fs', 'fs/promises', 'path', 'os', 'child_process', 'crypto'];
const toRenderer = ['@renderer/*', '**/renderer/**'];
const toMain = ['@main/*', '**/main/**'];
const toPreload = ['**/preload/**'];

function restrict(patterns, paths = []) {
  return {
    'no-restricted-imports': ['error', { paths: paths.map((name) => ({ name })), patterns }],
  };
}

export default tseslint.config(
  { ignores: ['node_modules/**', 'out/**', 'dist/**', 'src/renderer/vendor/**'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  { files: ['eslint.config.mjs'], extends: [tseslint.configs.disableTypeChecked] },

  // Rule 1: renderer never imports main, Node or Electron.
  {
    files: ['src/renderer/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...restrict([...toMain, ...toPreload, ...nodeBuiltins], ['electron']),
    },
  },
  // Rule 4: features talk to the book only through engine/BookView.
  {
    files: ['src/renderer/features/**/*.{ts,tsx}'],
    rules: restrict(
      [
        ...toMain,
        ...toPreload,
        ...nodeBuiltins,
        '**/vendor/foliate-js/**',
        '@renderer/engine/foliate/*',
        '@renderer/engine/pdf/*',
        'pdfjs-dist',
        'pdfjs-dist/*',
      ],
      ['electron'],
    ),
  },
  // Rule 2: main never imports renderer.
  {
    files: ['src/main/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: restrict([...toRenderer]),
  },
  {
    files: ['src/preload/**/*.ts'],
    rules: restrict([...toRenderer, ...toMain]),
  },
  // Rule 3: shared imports nothing from the other layers.
  {
    files: ['src/shared/**/*.ts'],
    rules: restrict([...toRenderer, ...toMain, ...toPreload, ...nodeBuiltins], ['electron']),
  },
);
