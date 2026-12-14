/**
 * Cloudflare Pages: every /api/ request to the framework-free core
 * (`server/core/router.ts`), with R2 as its store and the secrets from the
 * environment. Nothing else of the API lives here.
 */
import { handle } from '../../server/core/router.js';
import { r2Store } from '../_lib/r2-store.js';

export interface Env {
  /** R2: `hrave-uceni-data` in production, `hrave-uceni-data-preview` in previews. */
  DATA: R2Bucket;
  /** HMAC key of the session cookie (a secret in the Cloudflare settings). */
  SESSION_KEY: string;
}

export const onRequest: PagesFunction<Env> = ({ request, env }) =>
  handle(request, {
    store: r2Store(env.DATA),
    secrets: { sessionKey: env.SESSION_KEY },
    now: Date.now(),
    log: console,
  });
