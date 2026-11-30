/** One piece of page text as pdf.js reports it, reduced to what search needs. */
export interface SearchItem {
  str: string;
  /** PDF-space y of the top of the text (origin bottom-left). */
  top: number;
  /** The item ends a line. */
  eol: boolean;
}

export interface PageText {
  /** All text of the page with every run of whitespace collapsed to one space. */
  text: string;
  /** Where each item starts in `text`, with its top; in reading order. */
  spans: { start: number; top: number }[];
}

export interface TextMatch {
  start: number;
  end: number;
}

export interface Excerpt {
  pre: string;
  match: string;
  post: string;
}

/** Keeps the items of a pdf.js `TextContent` that carry text (marked-content entries do not). */
export function searchItemsFromContent(items: readonly unknown[]): SearchItem[] {
  const result: SearchItem[] = [];
  for (const raw of items) {
    if (typeof raw !== 'object' || raw === null) continue;
    const item = raw as Record<string, unknown>;
    const { str, transform, height, hasEOL } = item;
    if (typeof str !== 'string' || !Array.isArray(transform)) continue;
    const y: unknown = transform[5];
    if (typeof y !== 'number' || !Number.isFinite(y)) continue;
    result.push({
      str,
      top: y + (typeof height === 'number' && Number.isFinite(height) ? height : 0),
      eol: hasEOL === true,
    });
  }
  return result;
}

/** Joins the items into one searchable string. A line end counts as a space. */
export function buildPageText(items: readonly SearchItem[]): PageText {
  let text = '';
  const spans: PageText['spans'] = [];
  for (const item of items) {
    const piece = item.str.replace(/\s+/g, ' ');
    spans.push({ start: text.length, top: item.top });
    text += text.endsWith(' ') && piece.startsWith(' ') ? piece.slice(1) : piece;
    if (item.eol && !text.endsWith(' ')) text += ' ';
  }
  return { text, spans };
}

/** The top of the item the character at `offset` belongs to; `null` for a page without text. */
export function topAtOffset(spans: PageText['spans'], offset: number): number | null {
  let found: number | null = null;
  for (const span of spans) {
    if (span.start > offset) break;
    found = span.top;
  }
  return found;
}

/** All non-overlapping matches. Whitespace in the query is collapsed like the page text. */
export function findMatches(text: string, query: string, matchCase: boolean): TextMatch[] {
  const needle = query.replace(/\s+/g, ' ').trim();
  if (needle.length === 0) return [];
  // Lowercasing can change the length of a few characters; then offsets would no longer line up.
  const folded = matchCase ? text : text.toLowerCase();
  const hay = folded.length === text.length ? folded : text;
  const wanted = matchCase || hay === text ? needle : needle.toLowerCase();
  const matches: TextMatch[] = [];
  for (
    let from = hay.indexOf(wanted);
    from !== -1;
    from = hay.indexOf(wanted, from + wanted.length)
  ) {
    matches.push({ start: from, end: from + wanted.length });
  }
  return matches;
}

/** The match with up to `context` characters on each side, for a results list. */
export function makeExcerpt(text: string, match: TextMatch, context = 40): Excerpt {
  const before = text.slice(Math.max(0, match.start - context), match.start).trimStart();
  const after = text.slice(match.end, match.end + context).trimEnd();
  return {
    pre: match.start - context > 0 ? `\u2026${before}` : before,
    match: text.slice(match.start, match.end),
    post: match.end + context < text.length ? `${after}\u2026` : after,
  };
}
