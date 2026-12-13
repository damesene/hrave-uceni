/**
 * The API in the page (`pnpm dev` only): requests to `/api/*` go to the real
 * server core (`handle` from server/core/router.ts) over the dev store,
 * never to the network. It replaces the app's transport
 * (`#lib/state/api-transport.js`), so `account.svelte.ts` and the parent
 * view run unchanged.
 *
 * Browsers drop `Cookie` and `Origin` from a Request made in script and
 * `Set-Cookie` from a Response, so the session cookie is kept here: after a
 * login the core answers, the cookie is signed with the core's own
 * `signSession` (the dev key), and every request gets it and the page's
 * Origin through a headers object of its own.
 */
import { login, logout } from '../../../server/core/accounts.js';
import type { Context } from '../../../server/core/http.js';
import { ROUTES, handle, matchPath } from '../../../server/core/router.js';
import { SESSION_COOKIE, SESSION_DAYS, signSession } from '../../../server/core/session.js';
import { readFile, type Store } from '../../../server/core/store.js';
import type { ApiTransport } from '#lib/state/api-transport.js';
import { parseUser, parseUsers, userKey, usersKey } from '#lib/progress/files.js';
import type { KeyValueStorage } from '#lib/state/storage.js';
import { DEV_PREFIX } from './marker.js';

/** The dev API's session key: fixed, as the data is the developer's own. */
export const DEV_SESSION_KEY = `${DEV_PREFIX}session-key`;
const COOKIE_KEY = `${DEV_PREFIX}cookie`;

export interface DevServer {
  readonly store: Store;
  /**
   * One request to the API, as the app would send it (a path such as the
   * app's `API.results`), with the dev session; `at` is the time the API
   * sees (ms; default now), so a stage can play earlier days.
   */
  request(path: string, init?: RequestInit, at?: number): Promise<Response>;
  /** The transport the app uses in dev. */
  readonly transport: ApiTransport;
  /** Logged in on the dev API (a session cookie is kept). */
  readonly hasSession: boolean;
  /** Forgets the session (the app logs out at its next request). */
  forgetSession(): void;
  /** A session for `login` without its password (stages, actions): what a login would give. */
  startSession(login: string): Promise<void>;
}

export function devServer(options: {
  store: Store;
  storage: KeyValueStorage;
  origin: string;
  now?: () => number;
}): DevServer {
  const { store, storage, origin } = options;
  const now = options.now ?? (() => Date.now());

  async function mintCookie(loginName: string, at: number): Promise<void> {
    const users = await readFile(store, usersKey, parseUsers);
    const entry = users?.value.users[loginName];
    if (!entry) return;
    const user = await readFile(store, userKey(entry.folder), parseUser);
    if (!user) return;
    const value = await signSession(
      {
        user: entry.folder,
        version: user.value.sessionVersion,
        expires: at + SESSION_DAYS * 86_400_000,
      },
      DEV_SESSION_KEY,
    );
    storage.set(COOKIE_KEY, value);
  }

  async function request(path: string, init: RequestInit = {}, at = now()): Promise<Response> {
    const url = new URL(path, origin);
    const method = (init.method ?? 'GET').toUpperCase();
    const base = new Request(url, { method, body: init.body, headers: init.headers });
    // A headers object made on its own takes Cookie and Origin (a Request's would drop them).
    const headers = new Headers(base.headers);
    headers.set('origin', origin);
    const cookie = storage.get(COOKIE_KEY);
    if (cookie) headers.set('cookie', `${SESSION_COOKIE}=${cookie}`);
    const req = new Proxy(base, {
      get(target, prop) {
        if (prop === 'headers') return headers;
        const value = Reflect.get(target, prop, target) as unknown;
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
    const ctx: Context = {
      store,
      secrets: { sessionKey: DEV_SESSION_KEY },
      now: at,
      log: console,
    };
    const res = await handle(req, ctx);
    const route = ROUTES.find((r) => r.method === method && matchPath(r.path, url.pathname));
    if (res.status === 401 || route?.handler === logout) storage.remove(COOKIE_KEY);
    if (route?.handler === login && res.ok) {
      const body = (await res.clone().json()) as { profile?: { login?: unknown } };
      if (typeof body.profile?.login === 'string') await mintCookie(body.profile.login, at);
    }
    return res;
  }

  return {
    store,
    request,
    transport: {
      fetch: (url, init) => request(url, init),
      beacon(url, body) {
        void request(url, { method: 'POST', body, headers: { 'content-type': body.type } });
        return true;
      },
    },
    get hasSession() {
      return storage.get(COOKIE_KEY) !== null;
    },
    forgetSession: () => storage.remove(COOKIE_KEY),
    startSession: (loginName) => mintCookie(loginName, now()),
  };
}
