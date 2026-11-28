import type { EbrApi } from '@shared/ipc';

declare global {
  interface Window {
    /** Exposed by the preload script. */
    ebr: EbrApi;
  }
}
