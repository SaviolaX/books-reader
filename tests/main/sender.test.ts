import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isTrustedSenderUrl } from '@main/ipc/sender';

const indexPath = resolve('app', 'out', 'renderer', 'index.html');
const indexUrl = pathToFileURL(indexPath).href;
const prod = { devUrl: undefined, indexPath };
const dev = { devUrl: 'http://localhost:5173/', indexPath };

describe('isTrustedSenderUrl', () => {
  it('accepts the packaged index page (with hash or query)', () => {
    expect(isTrustedSenderUrl(indexUrl, prod)).toBe(true);
    expect(isTrustedSenderUrl(`${indexUrl}#x`, prod)).toBe(true);
  });

  it('rejects other files, remote pages and garbage in production', () => {
    expect(isTrustedSenderUrl('file:///tmp/evil.html', prod)).toBe(false);
    expect(isTrustedSenderUrl('https://example.com/', prod)).toBe(false);
    expect(isTrustedSenderUrl('http://localhost:5173/', prod)).toBe(false);
    expect(isTrustedSenderUrl('not a url', prod)).toBe(false);
  });

  it('accepts only the dev server origin in development', () => {
    expect(isTrustedSenderUrl('http://localhost:5173/index.html', dev)).toBe(true);
    expect(isTrustedSenderUrl('http://localhost:9999/', dev)).toBe(false);
    expect(isTrustedSenderUrl(indexUrl, dev)).toBe(false);
  });
});
