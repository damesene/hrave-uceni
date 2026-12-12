import { describe, expect, it } from 'vitest';
import type { ProblemOps } from '#lib/curriculum/settings.js';
import { seededRandom } from '../../../../tests/helpers/random.js';
import {
  answerMax,
  hasProblem,
  problemKey,
  problemRounds,
  problemsOf,
  typeAnswer,
  type ProblemOp,
  type ProblemRange,
} from './problems.js';

const DEFAULT: ProblemRange = { min: 10, max: 100, resultMax: 100, ops: 'both' };
const OPS: ProblemOps[] = ['add', 'sub', 'both'];

/** Ranges over min, max and resultMax (the setting limits), every operation set. */
function grid(step: number): ProblemRange[] {
  const out: ProblemRange[] = [];
  for (let min = 0; min <= 100; min += step) {
    for (let max = 0; max <= 100; max += step) {
      for (let resultMax = 10; resultMax <= 100; resultMax += step) {
        for (const ops of OPS) out.push({ min, max, resultMax, ops });
      }
    }
  }
  return out;
}

/** A stub returning `values` in turn, counting the calls. */
function stub(values: number[]) {
  let i = 0;
  const random = () => values[i++ % values.length];
  return {
    random,
    get calls() {
      return i;
    },
  };
}

describe('problemsOf', () => {
  it('problemsOf keeps both numbers in range and every result within the limits', () => {
    for (const range of grid(15)) {
      for (const op of ['add', 'sub'] as ProblemOp[]) {
        const bad = problemsOf(op, range).filter(
          (p) =>
            p.op !== op ||
            p.a < range.min ||
            p.a > range.max ||
            p.b < range.min ||
            p.b > range.max ||
            p.answer !== (op === 'add' ? p.a + p.b : p.a - p.b) ||
            p.answer < 0 ||
            p.answer > range.resultMax,
        );
        expect(bad, `${op} ${JSON.stringify(range)}`).toEqual([]);
      }
    }
  });

  it('problemsOf lists every pair once', () => {
    const add = problemsOf('add', { min: 0, max: 3, resultMax: 3, ops: 'add' });
    expect(add).toHaveLength(10);
    expect(new Set(add.map(problemKey)).size).toBe(10);
    const sub = problemsOf('sub', { min: 2, max: 4, resultMax: 100, ops: 'sub' });
    expect(sub).toHaveLength(6);
    expect(new Set(sub.map(problemKey)).size).toBe(6);
    expect(sub).toContainEqual({ op: 'sub', a: 2, b: 2, answer: 0 });
  });

  it('subtraction is never negative and respects the largest result', () => {
    const problems = problemsOf('sub', { min: 0, max: 100, resultMax: 10, ops: 'sub' });
    expect(problems.length).toBeGreaterThan(0);
    for (const p of problems) {
      expect(p.answer).toBeGreaterThanOrEqual(0);
      expect(p.answer).toBeLessThanOrEqual(10);
    }
  });
});

describe('hasProblem and answerMax', () => {
  it('hasProblem tells whether problemsOf finds any', () => {
    for (const range of grid(10)) {
      const oracle =
        range.ops === 'sub'
          ? problemsOf('sub', range).length > 0
          : problemsOf('add', range).length > 0;
      expect(hasProblem(range), JSON.stringify(range)).toBe(oracle);
    }
  });

  it('answerMax is the largest answer of problemsOf', () => {
    for (const range of grid(10).filter(hasProblem)) {
      const ops: ProblemOp[] = range.ops === 'both' ? ['add', 'sub'] : [range.ops];
      const answers = ops.flatMap((op) => problemsOf(op, range).map((p) => p.answer));
      expect(answerMax(range), JSON.stringify(range)).toBe(Math.max(...answers));
    }
  });
});

describe('typeAnswer', () => {
  it('typeAnswer replaces a lone zero and stops at the digit limit', () => {
    expect(typeAnswer('0', 7, 3)).toBe('7');
    expect(typeAnswer('0', 0, 3)).toBe('0');
    expect(typeAnswer('12', 3, 3)).toBe('123');
    expect(typeAnswer('123', 4, 3)).toBe('123');
    expect(typeAnswer('', 0, 2)).toBe('0');
    expect(typeAnswer('5', 6, 1)).toBe('5');
  });
});

describe('problemRounds', () => {
  it('problemRounds gives count problems, none twice while unused ones remain', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rounds = problemRounds(DEFAULT, 20, seededRandom(seed));
      expect(rounds).toHaveLength(20);
      expect(new Set(rounds.map(problemKey)).size).toBe(20);
    }
  });

  it('never the same problem twice in a row', () => {
    const narrow: ProblemRange = { min: 10, max: 11, resultMax: 100, ops: 'add' };
    expect(problemsOf('add', narrow)).toHaveLength(4);
    for (const range of [DEFAULT, narrow]) {
      for (let seed = 1; seed <= 200; seed++) {
        const rounds = problemRounds(range, 20, seededRandom(seed));
        expect(rounds).toHaveLength(20);
        const repeats = rounds.filter(
          (p, i) => i > 0 && problemKey(p) === problemKey(rounds[i - 1]),
        );
        expect(repeats, `seed ${seed}`).toEqual([]);
      }
    }
  });

  it('starts a new pass once every problem was used', () => {
    const narrow: ProblemRange = { min: 10, max: 11, resultMax: 100, ops: 'add' };
    for (let seed = 1; seed <= 50; seed++) {
      const rounds = problemRounds(narrow, 8, seededRandom(seed));
      expect(new Set(rounds.slice(0, 4).map(problemKey)).size).toBe(4);
    }
  });

  it('with one possible problem, repeats it', () => {
    const rounds = problemRounds(
      { min: 7, max: 7, resultMax: 100, ops: 'sub' },
      3,
      seededRandom(1),
    );
    expect(rounds).toEqual([
      { op: 'sub', a: 7, b: 7, answer: 0 },
      { op: 'sub', a: 7, b: 7, answer: 0 },
      { op: 'sub', a: 7, b: 7, answer: 0 },
    ]);
  });

  it('both draws the operation per round from the random source', () => {
    const range: ProblemRange = { min: 10, max: 100, resultMax: 100, ops: 'both' };
    const { random } = stub([0.2, 0, 0, 0.8, 0, 0, 0.2, 0, 0, 0.8, 0, 0]);
    const rounds = problemRounds(range, 4, random);
    expect(rounds.map((p) => p.op)).toEqual(['add', 'sub', 'add', 'sub']);
  });

  it('picks the smallest answer, then the first pair, with zero draws', () => {
    const range: ProblemRange = { min: 10, max: 100, resultMax: 100, ops: 'add' };
    expect(problemRounds(range, 1, () => 0)[0]).toEqual({ op: 'add', a: 10, b: 10, answer: 20 });
    expect(problemRounds({ ...range, ops: 'sub' }, 1, () => 0)[0]).toEqual({
      op: 'sub',
      a: 10,
      b: 10,
      answer: 0,
    });
  });

  // 2,000 games of 20 rounds: a few seconds, more on a busy machine.
  it('draws every possible result about equally', { timeout: 30_000 }, () => {
    for (const ops of ['add', 'sub'] as const) {
      const range: ProblemRange = { ...DEFAULT, ops };
      const counts = new Map<number, number>();
      let total = 0;
      for (let seed = 1; total < 20_000; seed++) {
        for (const p of problemRounds(range, 20, seededRandom(seed))) {
          counts.set(p.answer, (counts.get(p.answer) ?? 0) + 1);
          total++;
        }
      }
      const answers = new Set(problemsOf(ops, range).map((p) => p.answer));
      expect(counts.size).toBe(answers.size);
      const expected = 1 / answers.size;
      for (const answer of answers) {
        const share = (counts.get(answer) ?? 0) / total;
        expect(share, `${ops} ${answer}`).toBeGreaterThanOrEqual(0.5 * expected);
        expect(share, `${ops} ${answer}`).toBeLessThanOrEqual(1.5 * expected);
      }
    }
  });

  it('a forced repeat makes no pick draws', () => {
    const counting = stub([0.3]);
    const range: ProblemRange = { min: 7, max: 7, resultMax: 100, ops: 'sub' };
    problemRounds(range, 1, counting.random);
    expect(counting.calls).toBe(2);
    const three = stub([0.3]);
    problemRounds(range, 3, three.random);
    expect(three.calls).toBe(2);
  });

  it('both falls back to the other operation when one is used up', () => {
    const range: ProblemRange = { min: 50, max: 50, resultMax: 100, ops: 'both' };
    for (const values of [[0.2], [0.8], [0.2, 0, 0, 0.8], [0.8, 0, 0, 0.2, 0.9, 0.1]]) {
      const ops = problemRounds(range, 4, stub(values).random).map((p) => p.op);
      expect(ops[0]).not.toBe(ops[1]);
      expect(ops[1]).not.toBe(ops[2]);
      expect(ops[2]).not.toBe(ops[3]);
    }
    for (let seed = 1; seed <= 50; seed++) {
      const rounds = problemRounds(range, 4, seededRandom(seed));
      for (let i = 1; i < rounds.length; i++) expect(rounds[i].op).not.toBe(rounds[i - 1].op);
    }
  });

  it('only the chosen operation', () => {
    for (const ops of ['add', 'sub'] as const) {
      for (let seed = 1; seed <= 50; seed++) {
        for (const p of problemRounds({ ...DEFAULT, ops }, 10, seededRandom(seed))) {
          expect(p.op).toBe(ops);
        }
      }
    }
  });

  it('the same seed gives the same rounds', () => {
    expect(problemRounds(DEFAULT, 10, seededRandom(7))).toEqual(
      problemRounds(DEFAULT, 10, seededRandom(7)),
    );
  });

  it('throws when the range has no problem', () => {
    expect(() => problemRounds({ min: 60, max: 100, resultMax: 100, ops: 'add' }, 3)).toThrow(
      'No problem in range',
    );
  });
});
