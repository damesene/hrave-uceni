/**
 * Every API route in one table: method, path (`:name` takes one segment,
 * given to the handler as `params.name`) and handler. Hosts call `handle`:
 * `functions/api/[[path]].ts` on Cloudflare, `server/node.ts` on a server of
 * our own, the tests directly. A new endpoint is a handler and a line here.
 */
import { login, logout, progress, results } from './accounts.js';
import { error, type Context, type Handler } from './http.js';
import { parentAcornsChange, parentItems, parentMonth, parentUnlock } from './parent.js';
import { shop } from './shop.js';

export interface Route {
  method: 'GET' | 'POST';
  path: string;
  handler: Handler;
}

export const ROUTES: readonly Route[] = [
  { method: 'POST', path: '/api/login', handler: login },
  { method: 'POST', path: '/api/logout', handler: logout },
  { method: 'GET', path: '/api/progress', handler: progress },
  { method: 'POST', path: '/api/results', handler: results },
  { method: 'POST', path: '/api/shop', handler: shop },
  { method: 'POST', path: '/api/parent/unlock', handler: parentUnlock },
  { method: 'GET', path: '/api/parent', handler: parentMonth },
  { method: 'POST', path: '/api/parent/items', handler: parentItems },
  { method: 'POST', path: '/api/parent/acorns', handler: parentAcornsChange },
];

/** The route's params when `pathname` matches `path`, else null. */
export function matchPath(path: string, pathname: string): Record<string, string> | null {
  const want = path.split('/');
  const got = pathname.split('/');
  if (want.length !== got.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < want.length; i++) {
    if (want[i].startsWith(':')) {
      if (got[i] === '') return null;
      try {
        params[want[i].slice(1)] = decodeURIComponent(got[i]);
      } catch {
        return null;
      }
    } else if (want[i] !== got[i]) return null;
  }
  return params;
}

/** Answers an API request: its route's handler, 405 for another method, 404 for no route. */
export async function handle(request: Request, ctx: Context): Promise<Response> {
  const { pathname } = new URL(request.url);
  const allowed: string[] = [];
  for (const route of ROUTES) {
    const params = matchPath(route.path, pathname);
    if (!params) continue;
    if (route.method === request.method) return route.handler(request, ctx, params);
    allowed.push(route.method);
  }
  if (allowed.length) return error(405, 'method', { allow: allowed.join(', ') });
  return error(404, 'not-found');
}
