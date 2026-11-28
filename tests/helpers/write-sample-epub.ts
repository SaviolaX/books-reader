// Usage (Node 22.18+): node tests/helpers/write-sample-epub.ts <out.epub> [--script] [--paragraphs=N]
import { writeFileSync } from 'node:fs';
import { makeSampleEpub } from './make-epub.ts';

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--'));
if (!out) throw new Error('Missing output path');
const paragraphs = args.find((a) => a.startsWith('--paragraphs='))?.split('=')[1];
writeFileSync(
  out,
  makeSampleEpub({
    withScript: args.includes('--script'),
    ...(paragraphs ? { paragraphs: Number(paragraphs) } : {}),
  }),
);
