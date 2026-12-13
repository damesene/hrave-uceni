/**
 * The app on a server of our own (no Cloudflare): the static build and the
 * same API core as on Pages, with the data in a folder. Proof that moving
 * off Cloudflare is configuration, not a rewrite; not deployed.
 *
 *   pnpm build
 *   SESSION_KEY=<long random text> DATA_DIR=./data pnpm serve:node
 *
 * Environment: `SESSION_KEY` (required), `DATA_DIR` (default `data`, the
 * bucket's layout: `pnpm data:pull --out data` copies R2 there; the owner's
 * scripts manage it with `--dir data`), `BUILD_DIR` (default `build`),
 * `PORT` (default 4320), `HOST` (default 127.0.0.1). Behind a proxy that
 * serves https: the session cookie is `Secure`, which browsers accept on
 * http only for localhost.
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { handle } from './core/router.js';
import { fsStore } from './fs-store.js';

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

const sessionKey = process.env.SESSION_KEY ?? '';
if (!sessionKey) {
  console.error('Set SESSION_KEY (a long random text) to run the API.');
  process.exit(1);
}
const build = resolve(process.env.BUILD_DIR ?? 'build');
const store = fsStore(resolve(process.env.DATA_DIR ?? 'data'));
const port = Number(process.env.PORT ?? 4320);
const host = process.env.HOST ?? '127.0.0.1';
/** Request bodies the API takes are small (a results batch is at most 64 KiB). */
const MAX_BODY = 128 * 1024;

async function body(req: IncomingMessage): Promise<Uint8Array | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new Error('body too large');
    chunks.push(chunk as Buffer);
  }
  return new Uint8Array(Buffer.concat(chunks));
}

async function api(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers))
    if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const request = new Request(url, {
    method: req.method,
    headers,
    body: (await body(req)) as BodyInit | undefined,
  });
  const response = await handle(request, {
    store,
    secrets: { sessionKey },
    now: Date.now(),
    log: console,
  });
  const out: Record<string, string | string[]> = {};
  response.headers.forEach((v, k) => {
    if (k !== 'set-cookie') out[k] = v;
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length) out['set-cookie'] = cookies;
  res.writeHead(response.status, out);
  if (response.body) Readable.fromWeb(response.body as never).pipe(res);
  else res.end();
}

/** A file of the build, or index.html for an app route (the SPA fallback, as on Pages). */
async function file(res: ServerResponse, url: URL): Promise<void> {
  const path = normalize(join(build, decodeURIComponent(url.pathname)));
  let target = join(build, 'index.html');
  if (path.startsWith(build + sep)) {
    const found = await stat(path).catch(() => null);
    if (found?.isFile()) target = path;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(target)] ?? 'application/octet-stream' });
  createReadStream(target).pipe(res);
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? host}`);
  const run = url.pathname.startsWith('/api/') ? api(req, res, url) : file(res, url);
  run.catch((e) => {
    console.error('[server]', e);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
}).listen(port, host, () => {
  console.log(`Hravé učení on http://${host}:${port} (data in ${process.env.DATA_DIR ?? 'data'})`);
});
