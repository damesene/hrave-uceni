/**
 * F0 (docs/plans/accounts.md): how long PBKDF2-SHA256 takes in workerd, the
 * runtime of Cloudflare Workers, run locally by Miniflare, and in Node's Web
 * Crypto for comparison. Usage: `pnpm bench:pbkdf2`.
 *
 * Workers freeze the clock while code runs, so time inside the worker is not
 * measured: each request derives `n` keys and the time is taken outside, per
 * derivation, over several rounds (the median is printed).
 */
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

const ITERATIONS = [10_000, 20_000, 50_000, 100_000];
const PER_REQUEST = 20;
const ROUNDS = 5;

const worker = `
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const iterations = Number(url.searchParams.get('i'));
    const n = Number(url.searchParams.get('n'));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('heslo-1234'), 'PBKDF2', false, ['deriveBits']);
    for (let k = 0; k < n; k++) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
    }
    return new Response('ok');
  },
};`;

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function derive(iterations: number): Promise<void> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode('heslo-1234'),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const salt = crypto.getRandomValues(new Uint8Array(16));
  await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
}

const mf = new Miniflare(
  convertV4MiniflareOptions({ modules: true, script: worker, compatibilityDate: '2026-12-01' }),
);
try {
  await (await mf.dispatchFetch('http://bench/?i=1000&n=1')).text();
  console.log('iterations   workerd ms   node ms');
  for (const iterations of ITERATIONS) {
    const inWorker: number[] = [];
    const inNode: number[] = [];
    for (let round = 0; round < ROUNDS; round++) {
      let start = performance.now();
      const res = await mf.dispatchFetch(`http://bench/?i=${iterations}&n=${PER_REQUEST}`);
      if ((await res.text()) !== 'ok') throw new Error(`worker failed at ${iterations}`);
      inWorker.push((performance.now() - start) / PER_REQUEST);
      start = performance.now();
      for (let k = 0; k < PER_REQUEST; k++) await derive(iterations);
      inNode.push((performance.now() - start) / PER_REQUEST);
    }
    console.log(
      `${String(iterations).padStart(10)}   ${median(inWorker).toFixed(2).padStart(10)}   ${median(inNode).toFixed(2).padStart(7)}`,
    );
  }
  // Workers refuse more than 100,000 iterations (workerd issue 1346): check it here too.
  const over = await mf.dispatchFetch('http://bench/?i=100001&n=1');
  console.log(`100,001 iterations in workerd: HTTP ${over.status}`);
} finally {
  await mf.dispose();
}
