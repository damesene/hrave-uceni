/**
 * CPU of the worst realistic POST /api/results (docs/plans/accounts.md, F1):
 * `scripts/bench/results-case.ts` bundled with esbuild and run in workerd
 * (Miniflare) and in Node. Usage: `pnpm bench:results`.
 *
 * Workers freeze the clock while code runs, so the time is taken outside the
 * worker over `PER_REQUEST` handler runs per request (median of rounds).
 * The bucket is in memory: storage time is not CPU and is not counted.
 */
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { run, sizes } from './bench/results-case.ts';

const PER_REQUEST = 50;
const ROUNDS = 7;
/** Games in the batch; 0: one purchase (POST /api/shop). */
const CASES = [1, 10, 0];

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

// Workers allow only handlers as exports: the case is imported by a small entry.
const bundle = await build({
  stdin: {
    contents: `import { run } from './bench/results-case.ts';
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const statuses = await run(Number(url.searchParams.get('games')), Number(url.searchParams.get('n')));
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
const script = bundle.outputFiles[0].text;

const mf = new Miniflare(
  convertV4MiniflareOptions({ modules: true, script, compatibilityDate: '2026-12-01' }),
);
try {
  console.log('file sizes (bytes):', sizes());
  await (await mf.dispatchFetch('http://bench/?games=1&n=5')).text();
  await run(1, 5);
  console.log('games in batch   workerd ms   node ms   (per request, CPU only)');
  for (const games of CASES) {
    const inWorker: number[] = [];
    const inNode: number[] = [];
    for (let round = 0; round < ROUNDS; round++) {
      let start = performance.now();
      const res = await mf.dispatchFetch(`http://bench/?games=${games}&n=${PER_REQUEST}`);
      const text = await res.text();
      if (text !== 'ok') throw new Error(`worker failed: ${text}`);
      inWorker.push((performance.now() - start) / PER_REQUEST);
      start = performance.now();
      const statuses = await run(games, PER_REQUEST);
      if (!statuses.every((s) => s === 200)) throw new Error(`node failed: ${statuses}`);
      inNode.push((performance.now() - start) / PER_REQUEST);
    }
    console.log(
      `${(games ? String(games) : 'shop').padStart(14)}   ${median(inWorker).toFixed(2).padStart(10)}   ${median(inNode).toFixed(2).padStart(7)}`,
    );
  }
} finally {
  await mf.dispose();
}
