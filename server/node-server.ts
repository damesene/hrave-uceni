/**
 * The Node host of the API core (`server/node.ts` runs it): the static build
 * and `/api/*` through `handle`, the same core as on Pages.
 *
 * Every request URL is built on the configured public origin (the site's
 * address as the browser sees it, such as `https://hrave-uceni.example`),
 * never on the Host header: behind an https proxy the core's Origin check
 * then compares with the real site, and a broken Host cannot throw. No
 * request can end the process: each runs in its own try, and every stream
 * goes through `pipeline`, which reports an aborted download instead of
 * throwing it.
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream';
import type { Context } from './core/http.js';
import { handle } from './core/router.js';
import type { Store } from './core/store.js';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
};

/** Request bodies the API takes are small (a results batch is at most 64 KiB). */
const MAX_BODY = 128 * 1024;

export interface NodeServerOptions {
  store: Store;
  sessionKey: string;
  /** The site as the browser sees it: `https://hrave-uceni.example` (no path). */
  publicOrigin: string;
  /** The static build (`build/`). */
  buildDir: string;
  log?: Context['log'];
}

/** The request's URL on the public origin: the path and query from the request line only. */
export function requestUrl(publicOrigin: string, raw: string | undefined): URL {
  const url = new URL(publicOrigin);
  const target = raw && raw.startsWith('/') ? raw : '/';
  const q = target.indexOf('?');
  // Set as parts: a path such as `//other.example/x` stays a path on our origin.
  url.pathname = q < 0 ? target : target.slice(0, q);
  url.search = q < 0 ? '' : target.slice(q);
  return url;
}

class TooLarge extends Error {}

async function body(req: IncomingMessage): Promise<Uint8Array | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new TooLarge();
    chunks.push(chunk as Buffer);
  }
  return new Uint8Array(Buffer.concat(chunks));
}

export function createNodeServer(options: NodeServerOptions): Server {
  const { store, sessionKey, log = console } = options;
  const origin = new URL(options.publicOrigin).origin;
  const build = resolve(options.buildDir);
  const done = (what: string) => (error: Error | null | undefined) => {
    // A download the browser aborted is not an error of ours.
    if (error && (error as NodeJS.ErrnoException).code !== 'ERR_STREAM_PREMATURE_CLOSE')
      log.warn(`[server] ${what}`, error);
  };

  async function api(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers))
      if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
    let data: Uint8Array | undefined;
    try {
      data = await body(req);
    } catch (e) {
      if (!(e instanceof TooLarge)) throw e;
      res.writeHead(413).end();
      return;
    }
    const request = new Request(url, {
      method: req.method,
      headers,
      body: data as BodyInit | undefined,
    });
    const response = await handle(request, {
      store,
      secrets: { sessionKey },
      now: Date.now(),
      log,
    });
    const out: Record<string, string | string[]> = {};
    response.headers.forEach((v, k) => {
      if (k !== 'set-cookie') out[k] = v;
    });
    const cookies = response.headers.getSetCookie();
    if (cookies.length) out['set-cookie'] = cookies;
    res.writeHead(response.status, out);
    if (response.body) pipeline(Readable.fromWeb(response.body as never), res, done('api body'));
    else res.end();
  }

  /** A file of the build, or index.html for an app route (the SPA fallback, as on Pages). */
  async function file(res: ServerResponse, url: URL): Promise<void> {
    let target = join(build, 'index.html');
    let path: string | null = null;
    try {
      path = normalize(join(build, decodeURIComponent(url.pathname)));
    } catch {
      // A broken escape: the app's 404 page decides.
    }
    if (path?.startsWith(build + sep)) {
      const found = await stat(path).catch(() => null);
      if (found?.isFile()) target = path;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(target)] ?? 'application/octet-stream' });
    pipeline(createReadStream(target), res, done('file'));
  }

  const server = createServer((req, res) => {
    void (async () => {
      try {
        const url = requestUrl(origin, req.url);
        await (url.pathname.startsWith('/api/') ? api(req, res, url) : file(res, url));
      } catch (e) {
        log.error('[server]', e);
        if (!res.headersSent) res.writeHead(500);
        res.end();
      }
    })();
  });
  // A request line or header Node cannot parse: answered, never thrown.
  server.on('clientError', (_error, socket) => {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    else socket.destroy();
  });
  return server;
}
