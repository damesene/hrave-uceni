/**
 * Pyramid generation benchmark with quality scoring.
 *
 * Each distribution metric returns a score 0-100.
 * Total score = sum of all metric scores across all modes (higher = better).
 * Correctness rules are binary — any failure prints a big warning and exits 1.
 *
 * Usage: pnpm benchmark   or   npx tsx scripts/benchmark-pyramid.ts
 */
import {
  generatePyramid,
  hasDuplicateLow,
  isValidPyramid,
  type PyrType,
  type PyramidResult,
  type Op,
} from '../src/lib/games/math/pyramid.ts';

const N = 500;
/** Maxima benchmarked: the default and the largest the settings allow. Override: `pnpm benchmark 50`. */
const MAX_VALUES = process.argv
  .slice(2)
  .map(Number)
  .filter((n) => n >= 10);
if (MAX_VALUES.length === 0) MAX_VALUES.push(20, 100);
let MAX_NUM = MAX_VALUES[0];
const NO_DUPES = true;

// ── ANSI helpers ──────────────────────────────────────────────────────────────

const R = '\x1b[31m',
  G = '\x1b[32m',
  Y = '\x1b[33m',
  C = '\x1b[36m';
const B = '\x1b[1m',
  RST = '\x1b[0m';

function pct(n: number) {
  return (n * 100).toFixed(1) + '%';
}
function bar(n: number, width = 24) {
  const f = Math.round(Math.min(1, n) * width);
  return '[' + '█'.repeat(f) + '░'.repeat(width - f) + ']';
}

// ── Correctness rules (must be 100 %) ────────────────────────────────────────

function applyOp(a: number, x: number, op: Op) {
  return op === '+' ? a + x : a - x;
}

function checkArithmetic(r: PyramidResult): boolean {
  const [T, M1, M2, S1, S2, S3, A, Bv, C, D] = r.values;
  const [op0, op1, op2] = r.ops;
  return (
    applyOp(A, Bv, op0) === S1 &&
    applyOp(Bv, C, op0) === S2 &&
    applyOp(C, D, op0) === S3 &&
    applyOp(S1, S2, op1) === M1 &&
    applyOp(S2, S3, op1) === M2 &&
    applyOp(M1, M2, op2) === T
  );
}

interface Rule {
  name: string;
  fn: (r: PyramidResult) => boolean;
}

const COMMON_RULES: Rule[] = [
  { name: 'no negatives anywhere', fn: (r) => r.values.every((v) => v >= 0) },
  { name: 'no value exceeds maxNum', fn: (r) => r.values.every((v) => v <= MAX_NUM) },
  { name: 'arithmetic correct at all levels', fn: checkArithmetic },
  { name: 'T (top) >= 1', fn: (r) => r.values[0] >= 1 },
  {
    name: 'noDuplicates: 0 and 1 at most once each',
    fn: (r) => !hasDuplicateLow(...(r.values.slice(6, 10) as [number, number, number, number])),
  },
];

function rulesFor(kind: PyrType): Rule[] {
  const appRules: Rule = {
    name: 'isValidPyramid (the rules the app enforces)',
    fn: (r) => isValidPyramid(r, kind, MAX_NUM, NO_DUPES),
  };
  return [appRules, ...kindRules(kind)];
}

function kindRules(kind: PyrType): Rule[] {
  if (kind === 'addition')
    return [...COMMON_RULES, { name: 'all ops are +', fn: (r) => r.ops.every((o) => o === '+') }];
  if (kind === 'subtraction')
    return [...COMMON_RULES, { name: 'all ops are -', fn: (r) => r.ops.every((o) => o === '-') }];
  return [
    ...COMMON_RULES,
    { name: 'at least one + op', fn: (r) => r.ops.some((o) => o === '+') },
    { name: 'at least one - op', fn: (r) => r.ops.some((o) => o === '-') },
  ];
}

// ── Quality metrics → score 0-100 ────────────────────────────────────────────
//
// Each metric is a function that receives all N results and returns a score.
// score = 0   → worst possible
// score = 100 → ideal
//
// The benchmark sums all scores → total quality score.

interface Metric {
  name: string;
  ideal: string;
  fn: (rs: PyramidResult[]) => number;
}

/** How many distinct values across [0..maxNum] appear in ≥0.5% of base slots */
function coverageScore(rs: PyramidResult[], maxNum: number): number {
  const counts = new Array(maxNum + 1).fill(0);
  const total = rs.length * 4;
  for (const r of rs) for (const v of r.values.slice(6, 10)) counts[v]++;
  const threshold = total * 0.005;
  const covered = counts.filter((c) => c >= threshold).length;
  return (100 * covered) / (maxNum + 1);
}

/** Average (max_base - min_base) / maxNum per pyramid → spread */
function spreadScore(rs: PyramidResult[], maxNum: number): number {
  const avg =
    rs.reduce((sum, r) => {
      const base = r.values.slice(6, 10);
      return sum + (Math.max(...base) - Math.min(...base));
    }, 0) / rs.length;
  return (100 * avg) / maxNum;
}

/** Fraction of pyramids where base has ≥1 value > maxNum/2 AND ≥1 value < maxNum/2 */
function mixScore(rs: PyramidResult[], maxNum: number): number {
  const half = maxNum / 2;
  const rate =
    rs.filter((r) => {
      const base = r.values.slice(6, 10);
      return base.some((v) => v > half) && base.some((v) => v < half);
    }).length / rs.length;
  return 100 * rate;
}

/** Fraction of pyramids where at least one base value >= maxNum/2 */
function largeBaseScore(rs: PyramidResult[], maxNum: number): number {
  return (
    (100 * rs.filter((r) => r.values.slice(6, 10).some((v) => v >= maxNum / 2)).length) / rs.length
  );
}

/** Average T / maxNum */
function topUtilScore(rs: PyramidResult[], maxNum: number): number {
  return (100 * rs.reduce((s, r) => s + r.values[0], 0)) / rs.length / maxNum;
}

/** How evenly the 6 mixed-op combos are represented (1 if uniform, 0 if only 1 combo) */
function opVarietyScore(rs: PyramidResult[]): number {
  const counts: Record<string, number> = {};
  for (const r of rs) {
    const k = r.ops.join('');
    counts[k] = (counts[k] ?? 0) + 1;
  }
  const n = Object.keys(counts).length; // should be 6
  if (n === 0) return 0;
  // entropy-based: H / H_max where H_max = log2(6)
  const total = rs.length;
  let H = 0;
  for (const c of Object.values(counts)) {
    const p = c / total;
    H -= p * Math.log2(p);
  }
  return (100 * H) / Math.log2(6);
}

function metricsFor(kind: PyrType): Metric[] {
  if (kind === 'addition')
    return [
      {
        name: 'Coverage (distinct values well-represented)',
        ideal: '100',
        fn: (rs) => coverageScore(rs, MAX_NUM),
      },
      { name: 'Base spread (max−min) / maxNum', ideal: '50', fn: (rs) => spreadScore(rs, MAX_NUM) },
      {
        name: 'Mix: large AND small in same base',
        ideal: '~50',
        fn: (rs) => mixScore(rs, MAX_NUM),
      },
      {
        name: 'Large base value (≥ maxNum/2)',
        ideal: '>50',
        fn: (rs) => largeBaseScore(rs, MAX_NUM),
      },
      {
        name: 'Top utilisation (avg T / maxNum)',
        ideal: '>70',
        fn: (rs) => topUtilScore(rs, MAX_NUM),
      },
    ];
  if (kind === 'subtraction')
    return [
      {
        name: 'Coverage (distinct values well-represented)',
        ideal: '100',
        fn: (rs) => coverageScore(rs, MAX_NUM),
      },
      { name: 'Base spread (A−D) / maxNum', ideal: '>50', fn: (rs) => spreadScore(rs, MAX_NUM) },
      {
        name: 'Large base value A ≥ maxNum/2',
        ideal: '>60',
        fn: (rs) => largeBaseScore(rs, MAX_NUM),
      },
      {
        name: 'Top utilisation (avg T / maxNum)',
        ideal: '>15',
        fn: (rs) => topUtilScore(rs, MAX_NUM),
      },
    ];
  // mixed
  return [
    {
      name: 'Coverage (distinct values well-represented)',
      ideal: '100',
      fn: (rs) => coverageScore(rs, MAX_NUM),
    },
    { name: 'Base spread (max−min) / maxNum', ideal: '>40', fn: (rs) => spreadScore(rs, MAX_NUM) },
    { name: 'Mix: large AND small in same base', ideal: '>30', fn: (rs) => mixScore(rs, MAX_NUM) },
    { name: 'Op variety (entropy over 6 combos)', ideal: '100', fn: (rs) => opVarietyScore(rs) },
  ];
}

// ── Run one mode ──────────────────────────────────────────────────────────────

function runMode(kind: PyrType): number {
  const results: PyramidResult[] = Array.from({ length: N }, () =>
    generatePyramid(kind, MAX_NUM, NO_DUPES),
  );
  const rules = rulesFor(kind);
  const metrics = metricsFor(kind);

  console.log(`\n${B}${C}═══ ${kind.toUpperCase()} (n=${N}, maxNum=${MAX_NUM}) ═══${RST}`);

  // Correctness
  console.log(`\n  ${B}Correctness rules${RST}`);
  let allOk = true;
  for (const rule of rules) {
    const pass = results.filter((r) => rule.fn(r)).length;
    const ok = pass === N;
    allOk = allOk && ok;
    const icon = ok ? `${G}✓${RST}` : `${R}✗${RST}`;
    console.log(`  ${icon} ${rule.name}  ${ok ? '' : `${R}FAILED ${pass}/${N}${RST}`}`);
  }
  if (!allOk) {
    console.log(`  ${R}${B}⚠ CORRECTNESS FAILURES — algorithm is broken${RST}`);
    process.exitCode = 1;
  }

  // Quality metrics
  console.log(`\n  ${B}Quality metrics (score 0-100, higher = better)${RST}`);
  let totalScore = 0;
  for (const m of metrics) {
    const score = m.fn(results);
    totalScore += score;
    const col = score >= 60 ? G : score >= 35 ? Y : R;
    console.log(
      `  ${col}${score.toFixed(1).padStart(5)}${RST}  ${bar(score / 100)}  ${m.name}  ${Y}(ideal: ${m.ideal})${RST}`,
    );
  }
  console.log(
    `\n         ${B}Mode subtotal: ${totalScore.toFixed(1)} / ${metrics.length * 100}${RST}`,
  );

  // Histogram
  console.log(`\n  ${B}Base value histogram${RST}`);
  const buckets = 5,
    bSize = MAX_NUM / buckets;
  const counts = new Array(buckets).fill(0);
  for (const r of results)
    for (const v of r.values.slice(6, 10)) counts[Math.min(buckets - 1, Math.floor(v / bSize))]++;
  const bTotal = counts.reduce((a, c) => a + c, 0);
  for (let i = 0; i < buckets; i++) {
    const lo = Math.round(i * bSize),
      hi = Math.round((i + 1) * bSize) - 1;
    const rate = counts[i] / bTotal;
    const col = rate > 0.05 ? RST : Y;
    console.log(
      `  ${col}[${String(lo).padStart(2)}–${String(hi).padStart(2)}]  ${bar(rate)}  ${pct(rate)}${RST}`,
    );
  }

  return totalScore;
}

// ── Main ──────────────────────────────────────────────────────────────────────

for (const maxNum of MAX_VALUES) {
  MAX_NUM = maxNum;
  const scores = [runMode('addition'), runMode('subtraction'), runMode('mixed')];
  const grand = scores.reduce((a, b) => a + b, 0);
  const maxPossible = (5 + 4 + 4) * 100; // metrics per mode × 100

  console.log(
    `\n${B}═══ TOTAL QUALITY SCORE (maxNum ${maxNum}): ${grand.toFixed(1)} / ${maxPossible} ═══${RST}`,
  );
  console.log(
    `    addition: ${scores[0].toFixed(1)}   subtraction: ${scores[1].toFixed(1)}   mixed: ${scores[2].toFixed(1)}`,
  );
}
