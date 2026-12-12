import type { Random } from '#lib/utils.js';
import type { ProblemOps } from '#lib/curriculum/settings.js';

export type ProblemOp = 'add' | 'sub';

export interface ProblemRange {
  min: number;
  max: number;
  resultMax: number;
  ops: ProblemOps;
}

export interface Problem {
  op: ProblemOp;
  a: number;
  b: number;
  answer: number;
}

export const OP_SIGN: Record<ProblemOp, string> = { add: '+', sub: '−' };

export const problemKey = (p: Problem): string => `${p.op}:${p.a}:${p.b}`;

/** Every problem of one operation in the range, ordered by a then b. */
export function problemsOf(op: ProblemOp, range: ProblemRange): Problem[] {
  const { min, max, resultMax } = range;
  const out: Problem[] = [];
  for (let a = min; a <= max; a++) {
    for (let b = min; b <= max; b++) {
      if (op === 'add') {
        if (a + b <= resultMax) out.push({ op, a, b, answer: a + b });
      } else if (a >= b && a - b <= resultMax) {
        out.push({ op, a, b, answer: a - b });
      }
    }
  }
  return out;
}

/** Whether the enabled operations have at least one problem. */
export function hasProblem(range: ProblemRange): boolean {
  const { min, max, resultMax, ops } = range;
  return min <= max && (ops === 'sub' || 2 * min <= resultMax);
}

/** The largest answer any problem of the range can have (sizes the keypad input). */
export function answerMax(range: ProblemRange): number {
  const add = Math.min(range.resultMax, 2 * range.max);
  const sub = Math.min(range.resultMax, range.max - range.min);
  if (range.ops === 'add') return add;
  if (range.ops === 'sub') return sub;
  return Math.max(add, sub);
}

/** The input after typing `digit`: a lone "0" is replaced, a full input stays. */
export function typeAnswer(input: string, digit: number, maxDigits: number): string {
  if (input === '0') return String(digit);
  if (input.length >= maxDigits) return input;
  return input + String(digit);
}

/** The problems of one operation with the same answer, in `problemsOf` order. */
interface AnswerGroup {
  answer: number;
  problems: Problem[];
  /** How many of `problems` are unused in the current pass. */
  left: number;
}

function answerGroups(op: ProblemOp, range: ProblemRange): AnswerGroup[] {
  const byAnswer = new Map<number, AnswerGroup>();
  for (const p of problemsOf(op, range)) {
    const group = byAnswer.get(p.answer);
    if (group) group.problems.push(p);
    else byAnswer.set(p.answer, { answer: p.answer, problems: [p], left: 0 });
  }
  const groups = [...byAnswer.values()].sort((x, y) => x.answer - y.answer);
  for (const g of groups) g.left = g.problems.length;
  return groups;
}

/**
 * The game's problems, `count` of them (P6, P9, P10, P14). Per round: the
 * operation (for `both`, one draw), then the candidates (not used in this
 * pass, not the previous problem; else the other operation; else a new pass;
 * else the only problem again), then a result uniformly over the candidates'
 * distinct answers, ascending (one draw), and a pair with it in `problemsOf`
 * order (one draw). Throws when !hasProblem(range).
 */
export function problemRounds(
  range: ProblemRange,
  count: number,
  random: Random = Math.random,
): Problem[] {
  if (!hasProblem(range)) throw new Error('No problem in range');
  const groups: Record<ProblemOp, AnswerGroup[]> = {
    add: range.ops === 'sub' ? [] : answerGroups('add', range),
    sub: range.ops === 'add' ? [] : answerGroups('sub', range),
  };
  const groupOf = new Map<Problem, AnswerGroup>();
  for (const g of [...groups.add, ...groups.sub]) for (const p of g.problems) groupOf.set(p, g);
  // Pool objects are unique, so identity stands for `problemKey` here.
  const used = new Set<Problem>();
  const rounds: Problem[] = [];
  let prev: Problem | undefined;

  const isCandidate = (p: Problem) => p !== prev && !used.has(p);
  /** Groups with a candidate: the unused ones, less the previous problem if it is unused. */
  const candidateGroups = (op: ProblemOp): AnswerGroup[] =>
    groups[op].filter(
      (g) => g.left - (prev && groupOf.get(prev) === g && !used.has(prev) ? 1 : 0) > 0,
    );
  const markUsed = (p: Problem) => {
    if (used.has(p)) return;
    used.add(p);
    (groupOf.get(p) as AnswerGroup).left--;
  };
  const newPass = () => {
    used.clear();
    for (const g of [...groups.add, ...groups.sub]) g.left = g.problems.length;
  };

  for (let i = 0; i < count; i++) {
    const op: ProblemOp = range.ops === 'both' ? (random() < 0.5 ? 'add' : 'sub') : range.ops;
    const other: ProblemOp | undefined =
      range.ops === 'both' ? (op === 'add' ? 'sub' : 'add') : undefined;
    const candidates = (): AnswerGroup[] => {
      const own = candidateGroups(op);
      return own.length > 0 || !other ? own : candidateGroups(other);
    };

    let found = candidates();
    if (found.length === 0) {
      newPass();
      found = candidates();
    }
    let pick: Problem;
    if (found.length === 0) {
      // Exactly one problem in all enabled operations: repeat it.
      pick = prev as Problem;
    } else {
      const group = found[Math.floor(random() * found.length)];
      const withAnswer = group.problems.filter(isCandidate);
      pick = withAnswer[Math.floor(random() * withAnswer.length)];
    }
    markUsed(pick);
    rounds.push(pick);
    prev = pick;
  }
  return rounds;
}
