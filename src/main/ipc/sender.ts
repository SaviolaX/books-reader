import { pathToFileURL } from 'node:url';

export interface TrustedRenderer {
  /** Dev server URL (`ELECTRON_RENDERER_URL`), only set in development. */
  devUrl: string | undefined;
  /** Absolute path of the built renderer `index.html`. */
  indexPath: string;
}

/** True only for the app's own renderer page. Everything else is untrusted. */
export function isTrustedSenderUrl(url: string, trusted: TrustedRenderer): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  if (trusted.devUrl !== undefined) {
    try {
      return parsed.origin === new URL(trusted.devUrl).origin;
    } catch {
      return false;
    }
  }

  return (
    parsed.protocol === 'file:' &&
    parsed.href.split(/[?#]/)[0] === pathToFileURL(trusted.indexPath).href
  );
}
