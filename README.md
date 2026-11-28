# Ebooks Reader

Windows desktop e-book reader (EPUB, FB2, PDF) built with Electron, TypeScript and React.

> **Status:** early development (roadmap in `CLAUDE.md`). EPUB reading works at a basic level; FB2 and
> PDF are not supported yet.

## What works now

- Open an EPUB with **Open book…** or by dropping the file onto the window.
- Scrolled reading, contents panel (nested, follows your position, click to jump), progress and current
  section in the status bar.
- The reading position is remembered per book. (Temporary storage; it moves to a proper per-book file
  in a later step, so positions saved now may be lost then.)
- Scrolling past the end or start of a section continues into the next or previous one.
- Scripts inside books never run.

Not done yet: themes and text settings, bookmarks, notes, search, library, FB2, PDF.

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
