/**
 * What every API handler gets and the small pieces they share. A handler is
 * a plain function of a Request and a `Context`, framework-free: Pages
 * Functions (`functions/api/[[path]].ts`), the Node server (`server/node.ts`)
 * and the tests all call the same code through `handle` (router.ts).
 */
import { InvalidFile, WriteConflict, type Store } from './store.js';

export interface Context {
  /** Where the files live (R2, a folder, memory). */
  store: Store;
  secrets: {
    /** HMAC key of the session cookie (Cloudflare: the `SESSION_KEY` secret). */
    sessionKey: string;
  };
  /** The time of the request (ms since 1970); tests set it. */
  now: number;
  log: Pick<Console, 'error' | 'warn'>;
}

/** A route's handler; `params` are the route's `:names` (router.ts). */
export type Handler = (
  request: Request,
  ctx: Context,
  params: Record<string, string>,
) => Promise<Response>;

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  });
}

export const error = (status: number, code: string, headers: Record<string, string> = {}) =>
  json({ error: code }, status, headers);

/** A POST from another site (or without Origin): refused, so no page elsewhere can use the cookie. */
export function foreign(request: Request): boolean {
  return request.headers.get('origin') !== new URL(request.url).origin;
}

/** Runs a handler; a broken file or a lost write race is logged and answered, never thrown. */
export async function guarded(ctx: Context, run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof InvalidFile) {
      ctx.log.error(`[api] ${e.message}`);
      return error(500, 'invalid-file');
    }
    if (e instanceof WriteConflict) {
      ctx.log.error(`[api] ${e.message}`);
      return error(503, 'busy');
    }
    ctx.log.error('[api] unexpected', e);
    return error(500, 'internal');
  }
}

/** The body as JSON, at most `limit` bytes; undefined when it is not. */
export async function readJson(request: Request, limit: number): Promise<unknown> {
  const type = request.headers.get('content-type') ?? '';
  // sendBeacon sends text/plain (a CORS-safelisted type); fetch sends JSON.
  if (!type.includes('application/json') && !type.includes('text/plain')) return undefined;
  const text = await request.text();
  if (text.length > limit) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
