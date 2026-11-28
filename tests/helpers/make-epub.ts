import { strToU8, zipSync } from 'fflate';

export interface SampleEpubOptions {
  /** Paragraphs per chapter; more paragraphs make taller sections. */
  paragraphs?: number;
  /** Add an inline `<script>` and an `onclick` handler to chapter 1 (CSP must block both). */
  withScript?: boolean;
}

// 1x1 PNG; scaled with CSS in the book.
const PNG_1X1 = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  ),
  (c) => c.charCodeAt(0),
);

const xhtml = (title: string, body: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><meta charset="utf-8"/><title>${title}</title></head><body>${body}</body></html>`;

function chapter(n: number, paragraphs: number, extra = ''): string {
  const paras = Array.from(
    { length: paragraphs },
    (_, i) =>
      `<p>Chapter ${String(n)}, paragraph ${String(i + 1)}. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.</p>`,
  );
  // Sub-headings with ids give the contents entries to point at inside a section.
  if (n === 2) {
    paras.splice(Math.floor(paragraphs / 3), 0, '<h2 id="s21">Section 2.1</h2>');
    paras.splice(Math.floor((2 * paragraphs) / 3), 0, '<h2 id="s22">Section 2.2</h2>');
  }
  return xhtml(`Chapter ${String(n)}`, `<h1>Chapter ${String(n)}</h1>${extra}${paras.join('')}`);
}

/** Builds a small valid EPUB 3 in memory: 4 chapters, nested contents, one image. */
export function makeSampleEpub(options: SampleEpubOptions = {}): Uint8Array {
  const paragraphs = options.paragraphs ?? 60;
  const scriptHtml = options.withScript
    ? `<script>window.__bookScriptRan = true;</script><p id="clicker" onclick="window.__bookHandlerRan = true">Click me</p>`
    : '';
  const picture = `<p><img src="images/pic.png" alt="Sample" style="width:200px;height:100px"/></p>`;

  const nav = xhtml(
    'Contents',
    `<nav epub:type="toc"><ol>
      <li><a href="ch1.xhtml">Part I</a><ol>
        <li><a href="ch1.xhtml">Chapter 1</a></li>
        <li><a href="ch2.xhtml">Chapter 2</a><ol>
          <li><a href="ch2.xhtml#s21">Section 2.1</a></li>
          <li><a href="ch2.xhtml#s22">Section 2.2</a></li>
        </ol></li>
      </ol></li>
      <li><a href="ch3.xhtml">Part II</a><ol>
        <li><a href="ch3.xhtml">Chapter 3</a></li>
      </ol></li>
      <li><a href="ch4.xhtml">Chapter 4</a></li>
    </ol></nav>`,
  );

  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="id">urn:uuid:00000000-0000-0000-0000-000000000001</dc:identifier>
    <dc:title>Sample Book</dc:title>
    <dc:creator>Test Author</dc:creator>
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">2026-01-01T00:00:00Z</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
    <item id="ch2" href="ch2.xhtml" media-type="application/xhtml+xml"/>
    <item id="ch3" href="ch3.xhtml" media-type="application/xhtml+xml"/>
    <item id="ch4" href="ch4.xhtml" media-type="application/xhtml+xml"/>
    <item id="pic" href="images/pic.png" media-type="image/png"/>
  </manifest>
  <spine><itemref idref="ch1"/><itemref idref="ch2"/><itemref idref="ch3"/><itemref idref="ch4"/></spine>
</package>`;

  const container = `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`;

  return zipSync({
    // `mimetype` must be first and stored without compression.
    mimetype: [strToU8('application/epub+zip'), { level: 0 }],
    'META-INF/container.xml': strToU8(container),
    'OEBPS/content.opf': strToU8(opf),
    'OEBPS/nav.xhtml': strToU8(nav),
    'OEBPS/ch1.xhtml': strToU8(chapter(1, paragraphs, picture + scriptHtml)),
    'OEBPS/ch2.xhtml': strToU8(chapter(2, paragraphs)),
    'OEBPS/ch3.xhtml': strToU8(chapter(3, paragraphs)),
    'OEBPS/ch4.xhtml': strToU8(chapter(4, paragraphs)),
    'OEBPS/images/pic.png': PNG_1X1,
  });
}
