import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MemoryStore } from '../../../server/core/memory-store.js';
import { createNodeServer, requestUrl } from '../../../server/node-server.js';

/**
 * The Node host (server/node-server.ts): one bad request never ends the
 * process, the Origin check compares with the configured public origin
 * (behind an https proxy), and an aborted download is not an error.
 */
const PUBLIC = 'https://hrave-uceni.example';
let server: Server;
let base: string;
let dir: string;
const log = { error: vi.fn(), warn: vi.fn() };

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'hrave-uceni-build-'));
  await writeFile(join(dir, 'index.html'), '<!doctype html><p>app</p>');
  await writeFile(join(dir, 'big.js'), 'x'.repeat(8 * 1024 * 1024));
  server = createNodeServer({
    store: new MemoryStore(),
    sessionKey: 'k',
    publicOrigin: PUBLIC,
    buildDir: dir,
    log,
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
  await rm(dir, { recursive: true, force: true });
});

/** Sends raw bytes; resolves the first line of the answer. */
function raw(text: string): Promise<string> {
  const { port } = server.address() as AddressInfo;
  return new Promise((done, fail) => {
    const socket = connect(port, '127.0.0.1', () => socket.write(text));
    let got = '';
    socket.on('data', (d) => (got += d.toString()));
    socket.on('end', () => done(got.split('\r\n')[0]));
    socket.on('error', fail);
  });
}

const alive = async () => expect((await fetch(`${base}/1/english`)).status).toBe(200);

describe('the Node host', () => {
  it('builds every URL on the public origin, whatever the Host or path', () => {
    expect(requestUrl(PUBLIC, '/api/progress/1?x=1').href).toBe(`${PUBLIC}/api/progress/1?x=1`);
    expect(requestUrl(PUBLIC, '//evil.example/api/login').origin).toBe(PUBLIC);
    expect(requestUrl(PUBLIC, 'http://evil.example/').href).toBe(`${PUBLIC}/`);
    expect(requestUrl(PUBLIC, undefined).href).toBe(`${PUBLIC}/`);
  });

  it('survives a Host header that is not a host', async () => {
    const answer = await raw(
      'GET /api/progress/1 HTTP/1.1\r\nHost: a b\r\nConnection: close\r\n\r\n',
    );
    expect(answer).toMatch(/^HTTP\/1\.1 (400|401)/);
    await raw('GET /%zz HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n');
    await raw('NOT HTTP AT ALL\r\n\r\n');
    await alive();
  });

  it('takes POSTs from the public origin, not from the address it listens on', async () => {
    const login = (origin: string) =>
      fetch(`${base}/api/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin },
        body: JSON.stringify({ login: 'nikdo', password: 'x' }),
      });
    expect((await login(PUBLIC)).status).toBe(401);
    expect((await login(base)).status).toBe(403);
  });

  it('refuses a body too large and stays up', async () => {
    const res = await fetch(`${base}/api/results`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: PUBLIC },
      body: 'x'.repeat(200 * 1024),
    });
    expect(res.status).toBe(413);
    await alive();
  });

  it('takes an aborted download calmly', async () => {
    const controller = new AbortController();
    const res = await fetch(`${base}/big.js`, { signal: controller.signal });
    const reader = res.body!.getReader();
    await reader.read();
    controller.abort();
    await new Promise((done) => setTimeout(done, 100));
    await alive();
    expect(log.error).not.toHaveBeenCalled();
  });
});
