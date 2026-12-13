/**
 * How the account reaches the API: the one seam between the app and the
 * network. `account.svelte.ts` and `parent-api.ts` send every request through
 * `apiFetch` and every beacon through `apiBeacon`; by default they are the
 * browser's `fetch` and `sendBeacon`.
 *
 * `pnpm dev` only: the dev account (`src/lib/dev/`, loaded by
 * `src/hooks.client.ts` behind `import.meta.env.DEV`) calls `setApiTransport`
 * to answer `/api/*` in the page with the real server core. A build never
 * contains that call (`scripts/build-guard.ts`), so there the transport is
 * always the network.
 */
export interface ApiTransport {
  fetch(url: string, init?: RequestInit): Promise<Response>;
  /** Sends on page hide; false when it could not be queued. */
  beacon(url: string, body: Blob): boolean;
}

const network: ApiTransport = {
  fetch: (url, init) => fetch(url, init),
  beacon: (url, body) =>
    typeof navigator !== 'undefined' && !!navigator.sendBeacon && navigator.sendBeacon(url, body),
};

let current: ApiTransport = network;

export const apiFetch = (url: string, init?: RequestInit): Promise<Response> =>
  current.fetch(url, init);

export const apiBeacon = (url: string, body: Blob): boolean => current.beacon(url, body);

/** Replaces the transport (the dev account only); null puts the network back. */
export function setApiTransport(transport: ApiTransport | null): void {
  current = transport ?? network;
}
