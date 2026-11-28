# Vendored foliate-js

- Upstream: https://github.com/johnfactotum/foliate-js (MIT, see `LICENSE`)
- Commit: `78914aef4466eb960965702401634c2cb348e9b1` (2026-05-01)
- Files are copied as upstream except for the local patches listed below. Update by re-copying, then
  re-apply the patches from `patches/` (or drop one if upstream fixed it) and record the new commit.

Local patches (marked `EBR PATCH` in the code):

`patches/foliate-js-paginator.patch` holds both hunks (`paginator.js`, marked `EBR PATCH 1` and `EBR PATCH 2`).

1. `#justAnchored` is meant to skip the scroll
   event caused by anchoring, but as a plain flag it swallowed the user's next real scroll when anchoring
   changed nothing (no scroll event) or when the user's scroll merged into the same 250 ms debounce (e.g. a
   wheel gesture crossing into the next section). Progress and the saved position then lagged one gesture
   behind. The patch skips only while the scroll offset is still where anchoring left it. Found in a real
   Electron window (see task 2 notes in `CLAUDE.md`).
2. `#scrollToRect`: restore now lands one pixel above the anchor line. `scrollTop` is rounded by the browser and
   `getVisibleRange()` treats a line whose top is at or above the scroll offset as not visible, so the saved
   position drifted forward by about a line on every close and reopen (measured: 2324, 2337, 2371, 2389, 2407, 2441 px).

Left out on purpose:

- `pdf.js` and `vendor/pdfjs/` (13 MB): foliate-js's PDF adapter is experimental. PDF is handled by our own
  `PdfBookView` (task 6). `electron.vite.config.ts` replaces the `./pdf.js` import with a stub.
- `dict.js`, `opds.js`, `quote-image.js`, `reader.*`, `ui/`, `tests/`, `rollup/`, package and lint files: unused.
