# Ebooks Reader

Windows desktop e-book reader (EPUB, FB2, PDF) built with Electron, TypeScript and React.

> **Status:** early development (roadmap in `CLAUDE.md`). EPUB reading works at a basic level; FB2
> routing is in place but still needs real-book validation, and PDF opens in a basic viewer
> (no search yet; the packaged build is not checked).

## What works now

- Open an EPUB with **Open book…** or by dropping the file onto the window.
- Scrolled reading, contents panel (nested, follows your position, click to jump), progress and current
  section in the status bar.
- The reading position is remembered per book and follows the file's content, so renaming or moving
  the file keeps it. It is stored in one small file per book in the app's user-data folder.
  (Positions saved by the earlier temporary storage are not carried over.)
- Scrolling past the end or start of a section continues into the next or previous one.
- Back / Forward buttons return you to where you were before a contents jump.
- Bookmarks (menu bar): **Bookmarks → Add Bookmark Here** (Ctrl+D) saves your position (named after
  the section and progress). Pick a bookmark in the same menu to jump to it (Back returns you);
  **Delete Bookmark** removes one. They are stored with the book's other data.
- Notes (menu bar): **Notes → Edit Note for This Section…** (Ctrl+Shift+N) opens an editor in its own window that saves
  by itself. One note per contents entry; entries with a note get a ✎ in the contents. The Notes
  menu also lists, jumps to and deletes notes, and exports them as Markdown (copy, or save a
  `.md` file).
- Scripts inside books never run.
- Themes: nine built-in, your own (name and two colors), and sharing through `EBR1:` codes.
  Text settings: font, size, line height, text width. Changes show at once and are remembered.
- FB2 extensions (`.fb2`, `.fb2.zip`, `.fbz`) are routed to foliate-js; real-book validation is
  still in progress.
- PDF: continuous scrolling, contents (or "Page N" groups when the file has no outline), text
  selection, position remembered. Pages are recolored to the theme (switchable in the Aa panel);
  zoom presets there, or Ctrl + mouse wheel.

Not done yet: search, library, real-book FB2 validation, PDF search.

## Development

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev        # start the app with hot reload
npm run check      # typecheck + lint + format check + tests
npm run build      # production build into out/
```

`src/renderer/vendor/foliate-js` is a vendored copy with two small local patches; see `VENDOR.md` there.

Architecture, rules and roadmap: see `CLAUDE.md`.
