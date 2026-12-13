/**
 * The app on a server of our own (no Cloudflare): the static build and the
 * same API core as on Pages, with the data in a folder (`node-server.ts`).
 * Proof that moving off Cloudflare is configuration, not a rewrite; not
 * deployed.
 *
 *   pnpm build
 *   SESSION_KEY=<long random text> PUBLIC_ORIGIN=https://hrave-uceni.example \
 *     DATA_DIR=./data pnpm serve:node
 *
 * Environment: `SESSION_KEY` (required), `PUBLIC_ORIGIN` (required: the
 * site as the browser sees it, behind the https proxy; the API's Origin
 * check compares with it, `http://localhost:4320` for a local run),
 * `DATA_DIR` (default `data`, the bucket's layout: `pnpm data:pull --out
 * data` copies R2 there; the owner's scripts manage it with `--dir data`),
 * `BUILD_DIR` (default `build`), `PORT` (default 4320), `HOST` (default
 * 127.0.0.1). The session cookie is `Secure`, which browsers accept on http
 * only for localhost.
 */
import { resolve } from 'node:path';
import { fsStore } from './fs-store.js';
import { createNodeServer } from './node-server.js';

const sessionKey = process.env.SESSION_KEY ?? '';
const publicOrigin = process.env.PUBLIC_ORIGIN ?? '';
if (!sessionKey || !URL.canParse(publicOrigin)) {
  console.error('Set SESSION_KEY (a long random text) and PUBLIC_ORIGIN (the site, https://...).');
  process.exit(1);
}
const dataDir = process.env.DATA_DIR ?? 'data';
const port = Number(process.env.PORT ?? 4320);
const host = process.env.HOST ?? '127.0.0.1';

createNodeServer({
  store: fsStore(resolve(dataDir)),
  sessionKey,
  publicOrigin,
  buildDir: process.env.BUILD_DIR ?? 'build',
}).listen(port, host, () => {
  console.log(`Hravé učení on http://${host}:${port} as ${publicOrigin} (data in ${dataDir})`);
});
