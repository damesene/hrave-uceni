/**
 * CPU of the parent view's requests on a heavy month (docs/plans/accounts.md,
 * F3): `scripts/bench/parent-case.ts` bundled with esbuild and run in workerd
 * (Miniflare) and in Node. Usage: `pnpm bench:parent`.
 *
 * As `bench:results`: Workers freeze the clock while code runs, so the time
 * is taken outside the worker over `PER_REQUEST` runs (median of rounds),
 * and the bucket is in memory (storage time is not CPU). `month-parsed` adds
 * what parsing the month in the API would cost, the design not taken.
 */
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { run, sizes, type Case } from './bench/parent-case.ts';

const ROUNDS = 7;
const CASES: { kind: Case; per: number }[] = [
  { kind: 'month', per: 10 },
  { kind: 'month-parsed', per: 5 },
  { kind: 'unlock-pin', per: 20 },
  { kind: 'item', per: 20 },
  { kind: 'acorns', per: 20 },
];

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const bundle = await build({
  stdin: {
    contents: `import { run } from './bench/parent-case.ts';
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const statuses = await run(url.searchParams.get('kind'), Number(url.searchParams.get('n')));
    return new Response(statuses.every((s) => s === 200) ? 'ok' : statuses.join(','));
  },
};`,
    resolveDir: new URL('.', import.meta.url).pathname,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  write: false,
});

const mf = new Miniflare(
  convertV4MiniflareOptions({
    modules: true,
    script: bundle.outputFiles[0].text,
    compatibilityDate: '2026-12-01',
  }),
);
try {
  console.log('file sizes (bytes):', await sizes());
  // Warm up (and make the files once in each runtime).
  for (const { kind } of CASES) {
    await (await mf.dispatchFetch(`http://bench/?kind=${kind}&n=2`)).text();
    await run(kind, 2);
  }
  console.log('request          workerd ms   node ms   (per request, CPU only)');
  for (const { kind, per } of CASES) {
    const inWorker: number[] = [];
    const inNode: number[] = [];
    for (let round = 0; round < ROUNDS; round++) {
      let start = performance.now();
      const text = await (await mf.dispatchFetch(`http://bench/?kind=${kind}&n=${per}`)).text();
      if (text !== 'ok') throw new Error(`worker failed: ${text}`);
      inWorker.push((performance.now() - start) / per);
      start = performance.now();
      const statuses = await run(kind, per);
      if (!statuses.every((s) => s === 200)) throw new Error(`node failed: ${statuses}`);
      inNode.push((performance.now() - start) / per);
    }
    console.log(
      `${kind.padEnd(14)}   ${median(inWorker).toFixed(2).padStart(10)}   ${median(inNode).toFixed(2).padStart(7)}`,
    );
  }
} finally {
  await mf.dispose();
}
