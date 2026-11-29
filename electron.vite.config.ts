import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';
import type { Plugin } from 'vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import { aliases } from './build/aliases';

/**
 * The dev server needs an inline preamble (React refresh) and a websocket (HMR).
 * Production keeps the strict policy written in index.html.
 */
function devCsp(): Plugin {
  return {
    name: 'ebr-dev-csp',
    apply: 'serve',
    transformIndexHtml(html) {
      return html
        .replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
        .replace("connect-src 'self'", "connect-src 'self' ws://localhost:*");
    },
  };
}

/**
 * foliate-js lazy-imports its experimental PDF adapter (and a 13 MB pdf.js copy we do not vendor).
 * PDF is handled by our own PdfBookView, so the import resolves to a stub that fails clearly.
 */
function stubFoliatePdf(): Plugin {
  const stubId = '\0ebr-foliate-pdf-stub';
  return {
    name: 'ebr-stub-foliate-pdf',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source === './pdf.js' && importer?.includes('vendor/foliate-js')) return stubId;
      return null;
    },
    load(id) {
      if (id !== stubId) return null;
      return "export const makePDF = () => { throw new Error('PDF is opened by PdfBookView, not foliate-js'); };";
    },
  };
}

/**
 * pdf.js loads CMaps, standard fonts, wasm and ICC profiles at run time. They are copied as plain
 * files to `pdfjs/<dir>/` (served by the dev server, written into the build).
 */
function pdfjsAssets() {
  return viteStaticCopy({
    targets: ['cmaps', 'standard_fonts', 'wasm', 'iccs'].map((dir) => ({
      // Globs need forward slashes, also on Windows.
      src: resolve(process.cwd(), 'node_modules/pdfjs-dist', dir, '*').replaceAll('\\', '/'),
      dest: `pdfjs/${dir}`,
    })),
  });
}

export default defineConfig({
  main: {
    resolve: { alias: aliases },
  },
  preload: {
    resolve: { alias: aliases },
  },
  renderer: {
    root: resolve(process.cwd(), 'src/renderer'),
    resolve: { alias: aliases },
    plugins: [react(), devCsp(), stubFoliatePdf(), pdfjsAssets()],
  },
});
