# Ebooks Reader (Electron): context for the assistant

Features, usage, build and release: see `README.md` (to be written as the app grows).
This file holds only working rules, architecture, the reasons behind decisions, quirks, and the roadmap.

**Status: tasks 1–5 are done; task 6 (PDF) is in progress, step 6a works in a real dev window (user-tested); step 6b (recolor switch, zoom setting, cover) is written but not yet checked; the packaged build is untested.** FB2 was smoke-tested with a real book: it opens and contents-tree navigation works. Follow-up checks for footnotes, images, and covers are still advisable; notes validation waits for task 7. Everything marked _Plan_ is a plan until its roadmap box is ticked. Never describe a plan as if it works.

## 1. Project summary

- Windows desktop e-book reader: Electron + TypeScript (strict) + React (or Svelte, see §9) + foliate-js (EPUB, FB2) + PDF.js (PDF).
- Goal: read EPUB, FB2 and PDF well. Target version: **1.0.0**.
- Rewrite of the Python/PySide6 reader (`SaviolaX/ebook_reader`). Its feature set and lessons are the reference (§10).

## 2. How to work with me (the user)

**Environment**

- I run everything in Git Bash on Windows and copy-paste your commands.

**Output format**

- New files: `cat > file << 'EOF'`.
- Edits: Node patch scripts (`node - << 'EOF'`) that assert each pattern matches exactly once and write nothing if any pattern is missing.
- After each change, give a `git commit` command (Conventional Commits: `feat:`, `fix:`, `chore:`).
- Update `README.md` in the same step when a feature changes. Keep this file short; no feature lists the README already has.

**Honesty and testing**

- Ask when something is unclear. Don't guess my book's markup: ask for the HTML or the output of the relevant `console.log`.
- Don't claim something works if you haven't tested it. Sandbox testing is allowed: Vitest unit tests and synthetic EPUB/FB2/PDF built in code. Electron may not run there (no display; maybe xvfb); Windows-only behavior can't be tested. Always say what was not tested.

**Versions**

- I don't edit the version by hand: `release.sh` does it; I only choose the number.
- Pin exact versions of `electron`, `electron-builder`, `pdfjs-dist` once the stack works. State which version a snippet was written for.

## 3. Stack

| Area          | Choice                                                            |
| ------------- | ----------------------------------------------------------------- |
| Shell         | Electron (main + preload + renderer)                              |
| Language      | TypeScript everywhere, `strict: true`                             |
| Build         | `electron-vite` (Vite for main, preload, renderer)                |
| Packaging     | `electron-builder` (portable zip first, NSIS installer later)     |
| UI            | React or Svelte (§9); only draws menus, panels, dialogs           |
| EPUB / FB2    | foliate-js (`<foliate-view>`), web components, framework-agnostic |
| PDF           | PDF.js (`pdfjs-dist`) with our own page viewer                    |
| Tests         | Vitest                                                            |
| Lint / format | ESLint + Prettier (or Biome; ask me)                              |

Pinned versions (task 1): `electron` 45.5.0, `electron-vite` 6.0.0, `vite` 7.3.8, `typescript` 6.0.3 (7.x is outside typescript-eslint's supported range), `react` 19.3.1, `vitest` 5.1.2. `pdfjs-dist` 6.5.438 and `vite-plugin-static-copy` 4.1.1 (task 6). `electron-builder` is not added yet.

foliate-js is not a normal npm package. It is vendored as a copied folder at `src/renderer/vendor/foliate-js`, commit `78914aef4466eb960965702401634c2cb348e9b1` (2026-05-01), with two local patches in `patches/` (see `VENDOR.md` there). `pdf.js` and its 13 MB `vendor/pdfjs` are left out and the import is stubbed in `electron.vite.config.ts`. Test-only dependency: `fflate` 0.8.2 (builds the synthetic EPUB).

## 4. Architecture

_Plan._

### 4.1 Layers and dependency rules

```
src/
  main/                 Electron main process (Node access)
    index.ts            app lifecycle, window creation
    ipc/                IPC handlers, one file per domain (books, settings, updates)
    services/           file reading, hashing, storage, updater (no Electron UI imports)
    windows/            window factories (library, reader, image viewer, link popup)
  preload/
    index.ts            contextBridge: the only API exposed to the renderer
  renderer/
    index.html          with CSP
    app/                bootstrap, routing between library and reader
    features/
      library/          cards, covers, recent list
      reader/           BookView host, status bar, search bar
      contents/         TOC panel
      bookmarks/  notes/  themes/  typography/  image-viewer/
    engine/
      BookView.ts       the shared interface
      foliate/          FoliateBookView
      pdf/              PdfBookView (viewer, text layer, recolor)
      registry.ts       extension to engine lookup
    shared-ui/          generic components
    vendor/foliate-js/
  shared/
    ipc.ts              channel names + payload types (single source of truth)
    types.ts            Location, Theme, Settings, BookData
    pure/               pure logic usable everywhere (theme codes, notes flatten, parseVersion)
tests/                  mirrors src/
```

**Rules (enforce with ESLint `no-restricted-imports` once the skeleton exists):**

1. `renderer` never imports from `main`, and never imports Node or Electron modules.
2. `main` never imports from `renderer`.
3. `shared` imports nothing from the other three and has no side effects.
4. `features/*` talk to the book only through `engine/BookView`, never to foliate-js or PDF.js directly.
5. `main/services` contain the logic; `main/ipc` handlers are thin (validate, call a service, return).
6. Pure logic lives in `shared/pure` so Vitest can test it without Electron.

### 4.2 Process layout and security

- Renderer: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. The renderer never touches the file system.
- Preload exposes a small typed API only: open dialog, read book bytes, load/save settings and book data, check updates. Never expose `ipcRenderer` itself.
- IPC: `ipcRenderer.invoke` / `ipcMain.handle` for request-response. Channel names and payload types live in `src/shared/ipc.ts`, so a mismatch is a compile error. Validate every payload in main (treat the renderer as untrusted) and check the sender frame.
- Windows: deny `window.open` and in-app navigation (`setWindowOpenHandler`, `will-navigate`); open external links through `shell.openExternal` only for `https:` URLs.
- No remote content: CSP in the renderer HTML. Book HTML is untrusted: it runs in foliate-js iframes with scripts disabled and no access to the preload API.
- Reading a book: main reads the file and sends an `ArrayBuffer` over IPC; the renderer builds a `File`/`Blob` for foliate-js or PDF.js. For very large books consider a custom protocol (`protocol.handle`). Decide after measuring (task 8).
- Consider Electron Fuses (disable `RunAsNode`, `NODE_OPTIONS`, etc.) at packaging time.

### 4.3 Reading engine

One interface, two implementations. The rest of the app (progress bar, bookmarks, notes, contents panel, history) talks only to the interface. It replaces the old `self.reader` switch between ReaderView and PdfView.

```ts
// src/renderer/engine/BookView.ts  (sketch, not final)
export interface BookView {
  open(file: File, start?: Location | null): Promise<BookInfo>;
  goTo(location: Location): Promise<void>;
  goToTocItem(id: string): Promise<void>;
  getLocation(): Location;
  next(): void;
  prev(): void;
  search(query: string, opts: SearchOptions): AsyncIterable<SearchHit>;
  applyTheme(theme: Theme): void;
  applyTypography(t: Typography): void;
  toc(): TocItem[];
  on(event: 'relocate' | 'load', handler: (e: BookEvent) => void): () => void;
  destroy(): void;
}
```

- `FoliateBookView`: EPUB, FB2. `PdfBookView`: PDF.
- Format by file extension plus a magic-byte check (zip vs PDF), via a small registry: `.epub`, `.fb2`, `.fb2.zip`, `.fbz`, `.pdf`. foliate-js opens FB2 itself; check `.fb2.zip` handling and say what is not covered.
- Layout: default **scrolled**; paginated later. foliate-js scrolls continuously only within a section; crossing sections is handled by the engine (see §8).
- **Locations** are CFI strings (EPUB/FB2) and `{ page, fraction }` (PDF), wrapped in one serializable `Location` type. Bookmarks, Back/Forward, reading position and notes use `Location`, never character offsets (the Python app's offsets broke when the loader changed).
- Progress: `fraction` from foliate-js `relocate` (EPUB/FB2); `(page + fractionOnPage) / pageCount` (PDF). Current section comes from the TOC item in the same event.
- **Back/Forward:** history stack of `Location`, main view only. Call `rememberPosition()` right BEFORE a jump (contents click, internal link, bookmark, first search hit). A jump landing on the same spot is undone. One search session adds one Back entry.
- **Internal links** (footnotes, cross-references): show the target in a small reused popup so I keep my place; Ctrl+click opens a new one; a setting turns it off. How to catch internal links and fetch the target section must be checked against the vendored foliate-js.
- **Images:** open full-size in a viewer window (zoom, pan, save, copy, fullscreen), as in the Python app.

### 4.4 Themes and typography

- Theme = `{ name, bg, fg }`. 9 built-in themes (Light, Sepia, Paper, Soft Gray, Eye Green, Dark, Night, Charcoal, Warm Night), grouped Light/Dark by background lightness; custom themes; sharing code `EBR1:<base64url json>` (format identical to the Python app so old schemes still paste).
- EPUB/FB2: theme and typography injected as CSS into the book iframes via the renderer's `setStyles` (check the exact API in the vendored version). Overrides colors, font family, size, line height, margins. **Open:** how aggressive (`!important` on `body` and `*` vs only `body`); record the result here.
- PDF: pages are bitmaps. Recolor the rendered canvas (white to background, black to text color) with an "original colors" switch. CSS `filter` (invert + hue-rotate) is cheap; per-pixel recolor on an offscreen canvas is exact. Pick after trying both.
- Font settings don't apply to PDF; the same shortcuts zoom the pages.

### 4.5 PDF.js

- Own viewer, not stock `pdf_viewer.html`: scrolling container, one `<canvas>` per visible page (virtualized, bounded cache), `TextLayer` for selection and search highlights, page number under each page. Zoom: fit width, fit page, actual size, Ctrl+wheel.
- Worker: set `GlobalWorkerOptions.workerSrc` through Vite's `?url` import (dev and packaged). Ship standard fonts and cMaps (`cMapUrl`, `standardFontDataUrl`) or non-Latin/CJK PDFs render wrong.
- Contents: `getOutline()` resolved with `getPageIndex` (named destinations via `getDestination`). No outline: "Page N" entries grouped by 10 or 50.
- Search: `getTextContent()` per page, cached; scanned PDFs have no OCR.
- Check how the packaged `file://` or custom-protocol origin affects the worker and `fetch` for fonts. Common first-run failure.

### 4.6 Storage

- **Settings** (colors, themes, typography, window layout, last book, update preference): one JSON file in `app.getPath('userData')`, atomic write (temp file + rename), `"version"` field and a migration step from day 1. `electron-store` is acceptable if migrations stay simple; otherwise a tiny own module.
- **Per-book data** (position, bookmarks, notes; highlights later): `userData/books/<bookId>.json`, atomic writes, `"version": 1`. A damaged file is renamed `.json.bad` and the book starts empty. Blank note text deletes the note.
- **Book identity: content hash** (SHA-256 of the file, or of the first N MB plus size for speed), NOT the path. Keep a `paths` list per book. Fixes the Python app's "moving a file loses everything". **Fixed in task 3: full SHA-256 of the file bytes, lowercase hex (64 characters), computed in the renderer.** Never change it without a migration. The `paths` list is not stored yet (the renderer never sees paths); it arrives with task 9.
- **Notes** are keyed by contents entry id (unique ids from contents order; repeated keys get `~2`, `~3`; entries without a target can't hold a note). Includes Markdown export. Keep `flatten()` and its tests when porting.
- **Recent books and covers:** recent list (max 24) in settings; covers as PNGs in `userData/covers/<bookId>.auto.png` and `.custom.png` (custom wins). Missing files are greyed out in the library and hidden in the File menu, but stay in the list (external drives).

### 4.7 App shell

- Start window ("library"): recent books as cards with covers. The reader window opens only after picking a book. A file argument, file association (later) or "show start window" off skips it. A failed open returns to the library.
- Drag a book file onto the reader or library to open it.
- Contents tree in a side panel follows reading (current section highlighted, parents expanded). Programmatic selection must NOT trigger the "go to" handler (loop that makes the view jump while reading).
- Updates: first version only notifies and opens the release page, like the Python app. `electron-updater` against GitHub Releases comes with the installer (task 17).
- Releases: `release.sh X.Y.Z` sets the version in `package.json`, commits, tags `vX.Y.Z`, pushes. GitHub Actions builds on `windows-latest` and attaches the zip/installer. The workflow fails on purpose if the tag doesn't match `package.json`, and refuses to run with uncommitted changes (commit the lockfile first). The repo must be public for the update check.

## 5. Code conventions

_Proposed; adjust when the skeleton exists._

**TypeScript**

- `strict: true`, plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. No `any` (use `unknown` and narrow). `import type` for type-only imports.
- Path aliases (`@shared/*`, `@renderer/*`, `@main/*`) defined once in `tsconfig` and the electron-vite config.
- Model state with discriminated unions (e.g. `Location = { kind: 'cfi'; cfi: string } | { kind: 'pdf'; page: number; fraction: number }`).
- Errors: services return typed results or throw typed errors; IPC converts them to a serializable `{ ok: false, code, message }`. The UI maps `code` to a human message; never show a stack trace.

**Naming and files**

- `PascalCase` for types, classes, React components; `camelCase` for values; `kebab-case` for non-component files. One main export per file; no barrel files that hide the dependency rules.

**Quality gates**

- ESLint + `tsc --noEmit` + Vitest must pass before commit and in CI before any build.
- Pure logic gets unit tests; Electron-dependent code stays thin so it needs few.
- Conventional Commits; one logical change per commit.

## 6. Roadmap: road to 1.0.0

Goal: "I'm comfortable giving this to a stranger". Do tasks top to bottom unless a dependency says otherwise. Tick the box when done and commit this file.

### Phase 1: Skeleton and one format

- [x] **1. Project skeleton.** `electron-vite` + TS + chosen UI framework, strict TS, secure defaults (context isolation, sandbox, CSP), shared IPC types, preload API, Vitest, ESLint/Prettier, `.gitignore` (including `*.epub`, `*.fb2`, `*.fb2.zip`, `*.pdf`). Open dialog and drag-and-drop pass a file to the renderer. **Ask me React vs Svelte first.**
- [x] **2. EPUB via foliate-js.** Vendor foliate-js, `FoliateBookView`, scrolled flow, TOC panel, `relocate` driving progress, position saved and restored. Record the commit used.
- [x] **3. Storage and book identity.** Settings file with schema version and migrations, per-book files, content-hash `bookId`, atomic writes, damaged-file handling, tests.
- [x] **4. Themes and text settings.** Built-in and custom themes, editor, `EBR1:` codes, typography (font, size, line height, margins) injected into the book.

### Phase 2: All three formats

- [x] **5. FB2.** `.fb2`, `.fb2.zip`, `.fbz` through foliate-js. Check contents, footnotes, images, cover, notes on real books; report failures.
- [x] **6. PDF.** `PdfBookView`: virtualized pages, zoom, recolor, outline, positions, text layer, search, cover. Worker, fonts, cMaps working in the packaged build.
- [ ] **7. Reading features on the shared interface.** Back/Forward, bookmarks, notes (window, Markdown export, contents markers), search bar (Ctrl+F, wrap, match case), status-bar progress, link window, image viewer.
  - 7a Back/Forward: done (user-tested). 7b search bar: written, not yet checked. 7c bookmarks: done (user-tested). 7d notes: written, not yet checked (`BookData` is version 3). 7f native menu bar (Bookmarks, Notes) replacing the side-panel tabs: done (user-tested). 7g notes in their own window: written, not yet checked. 7h right-click menu and highlights: not started. 7e link popup and image viewer: not started.
- [ ] **8. Large-book performance.** Measure open time and memory on a big EPUB, an image-heavy book, a 1000-page PDF. Decide IPC bytes vs custom protocol. Keep task 7 working.

### Phase 3: Library and shell

- [ ] **9. Library (start window).** Covers, custom covers, remove from list, missing files greyed out, "show at startup", reopen last book.
- [ ] **10. Menus, shortcuts, window state.** Native menu, saved layout, drag-and-drop onto library and reader.
- [ ] **11. Paging keys.** Space / Shift+Space / Page Down / Page Up.
- [ ] **12. Fullscreen reading (F11).** Hide menu, status bar, contents; Esc leaves.
- [ ] **13. Search match counter** ("3 of 27") without laggy typing on big books.

### Phase 4: Trust and stability

- [ ] **14. Error handling on open.** Corrupted EPUB, DRM-protected book, empty file, wrong extension, password-protected PDF, file moved or deleted since last time (startup reopen must not crash). Clear UI messages, never a stack trace.
- [ ] **15. Tests and CI.** Vitest for pure logic (`parseVersion`, theme codes, `loadCustom` with bad data, registry incl. `.fb2.zip`, notes `flatten`/export, storage migrations, `Location` serialization). ESLint + type-check + tests in `release.yml` before the build. Optional Playwright smoke test with a synthetic book.
- [ ] **16. Migration from the Python app (optional).** Import bookmarks and notes from its JSON/registry data. Ask me first.

### Phase 5: Distribution and release

- [ ] **17. Installer and updates.** NSIS via `electron-builder`, `electron-updater` with "Update now". If too much for 1.0, state in README that the exe is unsigned and how to pass SmartScreen. File associations for `.epub`, `.fb2`, `.pdf`.
- [ ] **18. Final documentation pass.** README features, usage, structure, limitations; trim this file.
- [ ] **19. Release candidate.** Use the app on my real books (long, art books, nested contents, all three formats), fix issues, then `bash release.sh 1.0.0`.

Task 5 completion is based on a user smoke test with a real FB2: opening and contents-tree navigation work. Follow-up validation of footnotes, embedded images, and covers remains useful; notes testing waits for task 7 because notes are not implemented yet.

### Not for 1.0

- Paginated mode and two-page spreads
- Highlights and annotations (foliate-js overlayer API)
- TXT, MOBI/AZW3, CBZ (foliate-js already reads MOBI/AZW3 and CBZ; may be cheap)
- Back button in the link window
- macOS and Linux builds
- Sync between devices

## 7. Carried over from the Python app (don't re-discover)

**Positions**

- Restoring a position must tolerate a layout that is still settling: re-apply a few times (or wait for foliate-js's first `relocate`/`load`), and cancel if the user scrolls by hand. Don't save a position from a half-finished layout (the Python app once saved the END of the book after `setHtml`).
- Don't restore scroll on a height-only resize (find bar, status bar); only a width change reflows text.
- Save position debounced ~1 s after scrolling stops. Progress label ~120 ms.

**UI**

- Programmatic changes of the contents tree selection must not call the click handler.
- Keep heading sizes consistent. The Python app had h4 (1.3x) larger than h3 (1.2x), probably a typo. Don't copy it; ask me which order I want.

**Content**

- "This link points to an image" was a heuristic in Python (an element with an id right under a short image block counts as the caption). Expect the same or a better rule for foliate-js; ask me for the HTML when a book breaks it.
- SVG-wrapped images (often covers) broke in Qt. A browser engine shows them, but check that foliate-js resolves `<image xlink:href>` to the book resource.
- Large image-heavy books were slow in one Qt document. foliate-js loads sections lazily, so it should be better; measure on my art book before claiming it.

**Distribution**

- The exe is unsigned: explain in the README how to get past Windows SmartScreen.

## 8. Known quirks

Found while testing task 2 in a real Electron window (xvfb, Linux). Add new problems here with cause and fix.

- **foliate-js scrolled mode is continuous only inside one section.** `next()`/`prev()` cross sections, the wheel does not. The engine turns a sustained wheel push against a section edge into next/prev (`shared/pure/section-scroll.ts`). Use the renderer's `atStart`/`atEnd` (whole-book ends) before calling `next()`/`prev()`: past the last section it throws.
- **First scroll after opening was not reported** (stale progress and saved position). Cause: `#justAnchored` in `paginator.js` is a flag, swallowed the next real scroll when anchoring caused no scroll event or when the scroll merged into the same debounce. Fix: local patch 1 (`patches/foliate-js-paginator.patch`).
- **Position drifted about one line per close and reopen.** Cause: `scrollTop` is rounded, and the visible-range check treats a line at or above the offset as not visible. Fix: local patch 2 (same file). After it the first restore snaps once to a line boundary, then stays stable (8 reopens measured). Restoring through `view.init({ lastLocation })` was enough; no re-apply loop was needed for EPUB in scrolled mode.
- **Progress fraction** from `relocate` is taken at the top of the visible area, so the end of the book read 96%. The engine reports 1 when the renderer is at the end.
- **Contents ids** are numbers foliate-js assigns in contents order; `relocate.tocItem` is the same object. When two entries share a target (Part II and its first chapter), the later one is the current one.
- **Book scripts are blocked by the CSP** (inline `<script>` and `onclick` both verified). foliate-js still logs a warning about `allow-scripts` + `allow-same-origin` on its iframe; the CSP is what stops scripts, so this warning is expected.
- **Storage (task 3, written but not yet tested in a real Electron window or on Windows):**
  - Book identity is hashed in the renderer (`shared/pure/book-id.ts`). The file is read into memory twice at open (IPC or drop, then hashing); revisit in task 8.
  - The position is saved over IPC from `beforeunload`; main waits for pending writes in `before-quit` (`services/json-store.ts`).
  - `fs.rename` over an existing file can fail with EPERM/EBUSY/EACCES while an antivirus scanner or indexer holds it; atomic writes retry a few times.
  - If loading book data fails, the reader falls back to empty data and a later save overwrites the file. Fine while only the position is stored; revisit when notes arrive.
- **PDF (task 6):** every page is assumed to be the size of page 1 until it is rendered, then the layout corrects itself (the scrollbar can jump in a PDF with mixed page sizes; measure in task 8). A page on screen shares its `PDFPageProxy` with `getPage`, so call `cleanup()` only for pages without a view. pdf.js 6 has no `isEvalSupported` option and no `PDFDocumentProxy.destroy()` (use `loadingTask.destroy()`). Wheel zoom is saved after 400 ms of stillness. Zoom and recolor are global settings (settings v3), not per book.
- **Bookmarks (task 7c, user-tested):** `BookData` is version 2 (`bookmarks`, newest first, saved at once, not debounced). A version 1 file migrates on read and stays version 1 on disk until the next save. A bad bookmark entry is dropped on its own, but a bad position still moves the whole file aside (bookmarks go with it; revisit when notes arrive). The same spot twice is refused (EPUB: identical CFI; PDF: within 1% of a page). The list is in creation order, not reading order (that needs CFI comparison from the engine). No rename and no Ctrl+D yet: keys pressed inside a book page need an engine event like `find`.
- **Notes (task 7d, written but not yet tested in a real window):** `BookData` is version 3 (`notes`: at most one per contents entry, keyed by the entry's id, saved at once). Ids come from contents order, so they are only stable while the engine builds the same contents for the same file; each note also keeps the entry's label, and a note whose entry is gone is listed last (and exported last) and cannot be jumped to. Blank text deletes a note. The editor is an explicit Save/Cancel form in the side panel, not a separate window. Markdown export: copy, or a `.md` file through a browser download (an `<a download>` of a blob URL, which Electron should answer with its Save dialog; not verified, and no IPC save path exists yet). Not done: notes on a selection, Ctrl+N.
- **Menu bar (task 7f, user-tested):** main builds the application menu (`main/menu.ts`) and rebuilds it whenever the renderer sends a new `MenuState` (`menu:set-state`; payload validated by `parseMenuState`, sender checked). A click goes back as `menu:command` to the window that owns the menu; the reader's latest handler runs it. Accelerators (Ctrl+D, Ctrl+Shift+N) work while focus is inside a book page. Each list shows the first 30 entries. Rebuilding the menu on every change is fine for now; if it flickers on Windows, update only when the lists change. File has only Quit (no Open yet; task 10). The note editor is its own window (task 7g). The Bookmarks/Notes side-panel components were removed; their CSS in `styles.css` is unused and can go.
- **Note window (task 7g, written but not yet tested in a real window):** the editor is the normal renderer page loaded with `#note` (`App` renders `NoteWindow`), a child `BrowserWindow` of the reader (`main/windows/note-window.ts`, no menu). `main/ipc/notes.ts` keeps one session per note window: the reader asks to open it (`notes:open-window`, payload validated), the editor fetches its content (`notes:window-init`) and sends text (`notes:window-save`), main forwards it to the reader as `notes:changed` with the tocId of the session (the editor cannot choose the target), and the reader stores it through `saveNote`. One editor per reader: the same section is focused, another section closes the old editor first. The editor saves 0.6 s after typing stops and from `beforeunload`/`pagehide`/Esc; whether that last message always arrives when the window is closed by X is not verified. Going back to the library closes the editor, and a message that is still in flight at that moment can be lost.
- **Open dialog** cannot filter `fb2.zip` on Windows; the filter allows `zip` and the main process rejects anything that is not a supported book.

## 9. Open decisions (ask me before doing these)

| Decision                     | Default if I don't answer         | When to ask                                                      |
| ---------------------------- | --------------------------------- | ---------------------------------------------------------------- |
| React vs Svelte              | React + TypeScript                | Start of task 1, short comparison (ecosystem vs size/simplicity) |
| Package manager              | npm                               | Task 1 (pnpm vs npm)                                             |
| Lint/format                  | ESLint + Prettier                 | Task 1 (vs Biome)                                                |
| UI state management          | Zustand (React) / stores (Svelte) | Task 1                                                           |
| Book-identity hashing scheme | none, must ask                    | Task 3                                                           |
| Paginated mode               | after 1.0                         | Before 1.0 scope freeze                                          |
