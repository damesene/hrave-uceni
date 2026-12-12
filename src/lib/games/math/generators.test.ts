import { describe, expect, it } from 'vitest';
import { SUBJECT_SETTINGS } from '#lib/curriculum/settings.js';
import type { CauldronRecipe } from '#lib/content/types.js';
import { seededRandom } from '../../../../tests/helpers/random.js';
import { answerDigits, arithmeticProblem } from './arithmetic.js';
import { cauldronAmounts } from './cauldron.js';
import { pickStory, storyPicker } from './stories.js';
import {
  incidentLine,
  leftVerb,
  trainNumbers,
  wagonRows,
  wagonSize,
  wagonsPerRow,
  wagonWord,
} from './train.js';

const MATH = SUBJECT_SETTINGS.math.settings;
const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const SEEDS = range(1, 60);

describe('arithmeticProblem', () => {
  for (const kind of ['addition', 'subtraction'] as const) {
    it(
      `${kind}: numbers in 1..max for every allowed max, both ends reached`,
      { timeout: 30_000 },
      () => {
        for (const maxNum of range(MATH['learn-max'].min, MATH['learn-max'].max)) {
          const answers = new Set<number>();
          for (let seed = 1; seed <= 3000; seed++) {
            const { a, b, answer } = arithmeticProblem(
              kind,
              maxNum,
              seededRandom(seed * 100 + maxNum),
            );
            expect(answer).toBe(kind === 'addition' ? a + b : a - b);
            for (const n of [a, b, answer]) {
              expect(
                Number.isInteger(n) && n >= 1 && n <= maxNum,
                `${kind} ${maxNum}: ${a} ${b}`,
              ).toBe(true);
            }
            answers.add(answer);
          }
          expect(answers.has(kind === 'addition' ? maxNum : maxNum - 1), `${kind} ${maxNum}`).toBe(
            true,
          );
        }
      },
    );
  }
});

describe('arithmeticProblem coverage', () => {
  it('addition reaches a = max - 1 and subtraction a = max', () => {
    const as = (kind: 'addition' | 'subtraction') =>
      new Set(range(1, 2000).map((s) => arithmeticProblem(kind, 10, seededRandom(s)).a));
    expect(as('addition')).toEqual(new Set(range(1, 9)));
    expect(as('subtraction')).toEqual(new Set(range(2, 10)));
  });
});

describe('answerDigits', () => {
  it('counts the digits of the largest answer', () => {
    expect([9, 10, 99, 100].map(answerDigits)).toEqual([1, 2, 2, 3]);
  });
});

describe('cauldronAmounts', () => {
  const recipes: CauldronRecipe[] = [
    { name: 'two', ings: ['a', 'b'] },
    { name: 'three', ings: ['a', 'b', 'c'] },
    { name: 'four', ings: ['a', 'b', 'c', 'd'] },
  ];

  it(
    'amounts ≥ 1 add up to a total in ings+1..max, for every allowed max and filter',
    { timeout: 30_000 },
    () => {
      for (const maxNum of range(MATH['cauldron-max'].min, MATH['cauldron-max'].max)) {
        for (const filter of MATH['cauldron-ings'].options) {
          const totals = new Set<number>();
          for (const seed of SEEDS) {
            const round = cauldronAmounts(
              recipes,
              filter,
              maxNum,
              seededRandom(seed * 1000 + maxNum),
            );
            const n = round.recipe.ings.length;
            if (filter !== 0) expect(n).toBe(filter);
            expect(round.amounts).toHaveLength(n);
            expect(round.amounts.every((x) => Number.isInteger(x) && x >= 1)).toBe(true);
            expect(round.amounts.reduce((s, x) => s + x, 0)).toBe(round.total);
            expect(round.total).toBeGreaterThanOrEqual(n + 1);
            expect(round.total).toBeLessThanOrEqual(maxNum);
            expect(round.unknownIdx).toBeLessThan(n);
            totals.add(round.total);
          }
          if (filter === 4 && maxNum <= 8)
            expect(totals.has(maxNum), `max ${maxNum} reached`).toBe(true);
        }
      }
    },
  );

  it('reaches the maximum total (it used to stop one below)', () => {
    const totals = new Set(SEEDS.map((s) => cauldronAmounts(recipes, 2, 5, seededRandom(s)).total));
    expect(totals).toEqual(new Set([3, 4, 5]));
  });
});

describe('cauldronAmounts coverage', () => {
  const four: CauldronRecipe[] = [{ name: 'four', ings: ['a', 'b', 'c', 'd'] }];

  it('asks for every ingredient and puts the largest amount anywhere', () => {
    const unknown = new Set<number>();
    const largestAt = new Set<number>();
    const amounts = new Set<number>();
    for (const seed of range(1, 2000)) {
      const round = cauldronAmounts(four, 4, 12, seededRandom(seed));
      unknown.add(round.unknownIdx);
      largestAt.add(round.amounts.indexOf(Math.max(...round.amounts)));
      round.amounts.forEach((a) => amounts.add(a));
    }
    expect(unknown).toEqual(new Set([0, 1, 2, 3]));
    expect(largestAt).toEqual(new Set([0, 1, 2, 3]));
    // 4 ingredients up to 12: one amount can be 1..9.
    expect(amounts).toEqual(new Set(range(1, 9)));
  });

  it('gives every position the same average amount (the amounts are shuffled)', () => {
    const sums = [0, 0, 0, 0];
    const n = 4000;
    for (const seed of range(1, n)) {
      cauldronAmounts(four, 4, 20, seededRandom(seed)).amounts.forEach((a, i) => (sums[i] += a));
    }
    const means = sums.map((x) => x / n);
    expect(Math.max(...means) - Math.min(...means)).toBeLessThan(0.6);
  });

  it('rejects an ingredient count no recipe has', () => {
    expect(() => cauldronAmounts(four, 2, 20, seededRandom(1))).toThrow();
  });
});

describe('trainNumbers', () => {
  it('reaches every split of the train', () => {
    const taken = new Set(range(1, 3000).map((s) => trainNumbers(6, 6, seededRandom(s)).taken));
    expect(taken).toEqual(new Set(range(1, 5)));
  });

  it('treats min above max as max', () => {
    for (const seed of SEEDS) expect(trainNumbers(15, 8, seededRandom(seed)).total).toBe(8);
  });

  it('total in min..max, at least one wagon left and one taken', () => {
    const { min: lo, max: hi } = MATH['train-min'];
    for (const minNum of range(lo, hi)) {
      for (const maxNum of range(Math.max(minNum, MATH['train-max'].min), MATH['train-max'].max)) {
        for (const seed of SEEDS.slice(0, 10)) {
          const { total, taken, answer } = trainNumbers(minNum, maxNum, seededRandom(seed));
          expect(total).toBeGreaterThanOrEqual(Math.max(2, minNum));
          expect(total).toBeLessThanOrEqual(maxNum);
          expect(taken).toBeGreaterThanOrEqual(1);
          expect(answer).toBeGreaterThanOrEqual(1);
          expect(taken + answer).toBe(total);
        }
      }
    }
  });
});

describe('train texts', () => {
  it('puts "vagón" in the form that follows the number', () => {
    expect([0, 1, 2, 4, 5, 11, 20].map(wagonWord)).toEqual([
      'vagónů',
      'vagón',
      'vagóny',
      'vagóny',
      'vagónů',
      'vagónů',
      'vagónů',
    ]);
  });

  it('makes "zbývá" agree with the number', () => {
    expect([0, 1, 2, 4, 5, 20].map(leftVerb)).toEqual([
      'zbývá',
      'zbývá',
      'zbývají',
      'zbývají',
      'zbývá',
      'zbývá',
    ]);
  });

  it('fills the wagons into the incident sentence', () => {
    expect(incidentLine('Drak si odnesl {wagon}!', 3)).toBe('Drak si odnesl 3 vagóny!');
    expect(incidentLine('Drak si odnesl {wagon}!', 1)).toBe('Drak si odnesl 1 vagón!');
  });
});

describe('train layout', () => {
  it('shrinks the wagons for longer trains', () => {
    expect([5, 10, 11, 15, 16, 20].map((n) => wagonSize(n))).toEqual([44, 44, 38, 38, 32, 32]);
    expect(wagonSize(20, 7)).toBe(30);
  });

  it('puts 5 wagons in a row under 500px (7 for a train over 15), else 10', () => {
    expect([0, 360, 499, 500, 1280].map((w) => wagonsPerRow(w))).toEqual([10, 5, 5, 10, 10]);
    expect([0, 360, 499, 500].map((w) => wagonsPerRow(w, 20))).toEqual([10, 7, 7, 10]);
    expect(wagonsPerRow(360, 15)).toBe(5);
  });

  it('splits the wagons into rows, the last one shorter', () => {
    expect(wagonRows(0, 5)).toEqual([]);
    expect(wagonRows(5, 5)).toEqual([[0, 1, 2, 3, 4]]);
    expect(wagonRows(12, 5)).toEqual([
      [0, 1, 2, 3, 4],
      [5, 6, 7, 8, 9],
      [10, 11],
    ]);
  });
});

describe('pickStory', () => {
  const speakers = [
    { name: 'a', templates: ['a1', 'a2'] },
    { name: 'b', templates: ['b1'] },
  ];

  it('prefers unused sentences and repeats only when all were used', () => {
    for (const seed of SEEDS) {
      const used = new Set(['a1', 'b1']);
      expect(pickStory(speakers, used, seededRandom(seed)).template).toBe('a2');
      const all = new Set(['a1', 'a2', 'b1']);
      const { speaker, template } = pickStory(speakers, all, seededRandom(seed));
      expect(speaker.templates).toContain(template);
    }
  });
});

describe('storyPicker', () => {
  const speakers = [
    { name: 'a', templates: ['a1', 'a2'] },
    { name: 'b', templates: ['b1', 'b2', 'b3'] },
  ];

  it('uses every sentence once before repeating, and starts over after reset', () => {
    for (const seed of SEEDS) {
      const stories = storyPicker(speakers, seededRandom(seed));
      const first = Array.from({ length: 5 }, () => stories.next().template);
      expect(new Set(first).size).toBe(5);
      stories.reset();
      const again = Array.from({ length: 5 }, () => stories.next().template);
      expect(new Set(again).size).toBe(5);
    }
  });
});
