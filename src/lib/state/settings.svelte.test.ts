// @vitest-environment jsdom
import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import {
  normalizeProblems,
  normalizeTrain,
  problemsMinCap,
  SUBJECT_SETTINGS,
  type MathSettings,
  type ProblemOps,
} from '#lib/curriculum/settings.js';
import { hasProblem } from '#lib/games/math/problems.js';
import { coerce, gradeSettingsDef, SubjectSettings, subjectSettings } from './settings.svelte.js';
import { createStorage } from './storage.js';

function math(seed: Record<string, string> = {}) {
  const storage = createStorage(() => undefined);
  for (const [k, v] of Object.entries(seed)) storage.set(k, v);
  return { storage, settings: new SubjectSettings(SUBJECT_SETTINGS.math, storage) };
}

describe('reading', () => {
  it('gives defaults for missing values', () => {
    const { settings } = math();
    expect(settings.get('train-count')).toBe(5);
    expect(settings.get('pyramid-no-duplicates')).toBe(true);
    expect(settings.get('cauldron-ings')).toBe(0);
  });

  it('reads the keys the app has always used', () => {
    const { settings } = math({
      'hrave-uceni:math:pyramid-max': '50',
      'hrave-uceni:math:pyramid-no-duplicates': 'false',
      'hrave-uceni:math:cauldron-ings': '3',
    });
    expect(settings.get('pyramid-max')).toBe(50);
    expect(settings.get('pyramid-no-duplicates')).toBe(false);
    expect(settings.get('cauldron-ings')).toBe(3);
  });

  it('clamps numbers and rejects garbage', () => {
    const { settings } = math({
      'hrave-uceni:math:pyramid-max': '500',
      'hrave-uceni:math:learn-max': 'abc',
      'hrave-uceni:math:pyramid-no-duplicates': 'yes',
      'hrave-uceni:math:cauldron-ings': '5',
    });
    expect(settings.get('pyramid-max')).toBe(100);
    expect(settings.get('learn-max')).toBe(10);
    expect(settings.get('pyramid-no-duplicates')).toBe(true);
    expect(settings.get('cauldron-ings')).toBe(0);
  });

  it('pyramids in a game: 3 by default, 1 to 10', () => {
    expect(math().settings.get('pyramid-count')).toBe(3);
    expect(math().settings.def('pyramid-count')).toMatchObject({ min: 1, max: 10 });
    const low = math({ 'hrave-uceni:math:pyramid-count': '0' }).settings;
    expect(low.get('pyramid-count')).toBe(1);
    const high = math({ 'hrave-uceni:math:pyramid-count': '25' }).settings;
    expect(high.get('pyramid-count')).toBe(10);
  });

  it('reads stored train min above max as consistent values', () => {
    const { settings } = math({
      'hrave-uceni:math:train-min': '15',
      'hrave-uceni:math:train-max': '8',
    });
    expect(settings.get('train-min')).toBe(8);
    expect(settings.get('train-max')).toBe(8);
  });
});

describe('writing', () => {
  it('stores valid values under the subject key', () => {
    const { settings, storage } = math();
    settings.set('learn-count', 99);
    expect(settings.get('learn-count')).toBe(20);
    expect(storage.get('hrave-uceni:math:learn-count')).toBe('20');
    settings.set('pyramid-no-duplicates', false);
    expect(storage.get('hrave-uceni:math:pyramid-no-duplicates')).toBe('false');
  });

  it('lifts train max when min is raised above it', () => {
    const { settings, storage } = math({ 'hrave-uceni:math:train-max': '10' });
    settings.set('train-min', 14);
    expect(settings.all()).toMatchObject({ 'train-min': 14, 'train-max': 14 });
    expect(storage.get('hrave-uceni:math:train-max')).toBe('14');
  });

  it('lowers train min when max is lowered below it', () => {
    const { settings } = math({ 'hrave-uceni:math:train-min': '12' });
    settings.set('train-max', 6);
    expect(settings.all()).toMatchObject({ 'train-min': 6, 'train-max': 6 });
  });

  it('writes only the changed key when no group is involved', () => {
    const { settings, storage } = math();
    settings.set('train-count', 7);
    expect(storage.keys().sort()).toEqual(['hrave-uceni:math:train-count']);
  });

  it('writes the changed key even when it equals the default', () => {
    const { settings, storage } = math();
    settings.set('train-min', 5);
    expect(storage.get('hrave-uceni:math:train-min')).toBe('5');
    expect(storage.get('hrave-uceni:math:train-max')).toBeNull();
  });

  it('re-runs readers only for their own key or group', () => {
    const { settings } = math();
    let runs = 0;
    const cleanup = $effect.root(() => {
      $effect(() => {
        void settings.get('train-min');
        void settings.get('learn-max');
        runs++;
      });
    });
    flushSync();
    settings.set('cauldron-count', 3);
    flushSync();
    expect(runs).toBe(1);
    settings.set('train-max', 9);
    flushSync();
    cleanup();
    expect(runs).toBe(2);
  });

  it('can be set inside an $effect without subscribing it', () => {
    const { settings } = math();
    let runs = 0;
    const cleanup = $effect.root(() => {
      $effect(() => {
        runs++;
        settings.set('train-min', 8);
      });
    });
    flushSync();
    settings.set('cauldron-count', 3);
    settings.set('train-max', 15);
    flushSync();
    cleanup();
    expect(runs).toBe(1);
  });

  it('is reactive', () => {
    const { settings } = math();
    const seen: number[] = [];
    const cleanup = $effect.root(() => {
      $effect(() => {
        seen.push(settings.get('train-min'));
      });
    });
    flushSync();
    settings.set('train-min', 7);
    flushSync();
    cleanup();
    expect(seen).toEqual([5, 7]);
  });
});

describe('normalizeTrain', () => {
  const defs = SUBJECT_SETTINGS.math.settings;
  const base = normalizeTrain(
    Object.fromEntries(
      Object.entries(SUBJECT_SETTINGS.math.settings).map(([k, d]) => [k, d.default]),
    ) as Parameters<typeof normalizeTrain>[0],
    undefined,
    defs,
  );

  it('leaves consistent values alone', () => {
    expect(normalizeTrain(base, 'train-min', defs)).toBe(base);
  });

  it('uses the limits it is given (grade overrides)', () => {
    const narrow = { ...defs, 'train-max': { ...defs['train-max'], max: 12 } };
    const raised = normalizeTrain(
      { ...base, 'train-min': 20, 'train-max': 5 },
      'train-min',
      narrow,
    );
    expect(raised).toMatchObject({ 'train-min': 12, 'train-max': 12 });
  });

  it('keeps both values within their own limits', () => {
    // min 2 (its lowest) with max lowered to 1 is not possible; max cannot go below 5.
    const raised = normalizeTrain({ ...base, 'train-min': 20, 'train-max': 5 }, 'train-min', defs);
    expect(raised).toMatchObject({ 'train-min': 20, 'train-max': 20 });
    const lowered = normalizeTrain({ ...base, 'train-min': 12, 'train-max': 5 }, 'train-max', defs);
    expect(lowered).toMatchObject({ 'train-min': 5, 'train-max': 5 });
  });
});

describe('normalizeProblems', () => {
  const defs = SUBJECT_SETTINGS.math.settings;
  type Values = Parameters<typeof normalizeProblems>[0];
  const base = Object.fromEntries(
    Object.entries(defs).map(([k, d]) => [k, d.default]),
  ) as unknown as Values;
  /** min, max, result max, operations: the order of the plan's examples table. */
  const v = (min: number, max: number, res: number, ops: ProblemOps): Values => ({
    ...base,
    'problems-min': min,
    'problems-max': max,
    'problems-result-max': res,
    'problems-ops': ops,
  });
  const four = (values: Values) => [
    values['problems-min'],
    values['problems-max'],
    values['problems-result-max'],
    values['problems-ops'],
  ];

  it('leaves consistent values alone', () => {
    expect(normalizeProblems(base, undefined, defs)).toBe(base);
    const narrow = v(20, 40, 50, 'both');
    expect(normalizeProblems(narrow, 'problems-min', defs)).toBe(narrow);
  });

  const examples: [string, Values, keyof MathSettings | undefined, (string | number)[]][] = [
    ['defaults, nothing changed', v(10, 100, 100, 'both'), undefined, [10, 100, 100, 'both']],
    ['min raised past the cap', v(60, 100, 100, 'both'), 'problems-min', [50, 100, 100, 'both']],
    [
      'min raised lifts the result max',
      v(40, 100, 60, 'add'),
      'problems-min',
      [40, 100, 80, 'add'],
    ],
    [
      'result max lowered lowers min',
      v(20, 100, 30, 'add'),
      'problems-result-max',
      [15, 100, 30, 'add'],
    ],
    [
      'result max lowered without addition',
      v(20, 100, 30, 'sub'),
      'problems-result-max',
      [20, 100, 30, 'sub'],
    ],
    ['switching to addition caps min', v(70, 90, 100, 'add'), 'problems-ops', [50, 90, 100, 'add']],
    [
      'switching to both lifts the result max',
      v(30, 100, 40, 'both'),
      'problems-ops',
      [30, 100, 60, 'both'],
    ],
    ['min raised above max lifts max', v(80, 60, 100, 'sub'), 'problems-min', [80, 80, 100, 'sub']],
    [
      'max lowered below min lowers min',
      v(30, 20, 100, 'sub'),
      'problems-max',
      [20, 20, 100, 'sub'],
    ],
    [
      'min raised lifts the result max and max',
      v(45, 30, 60, 'add'),
      'problems-min',
      [45, 45, 90, 'add'],
    ],
    ['stored min too large for addition', v(30, 100, 40, 'add'), undefined, [20, 100, 40, 'add']],
    ['stored min above max', v(70, 50, 100, 'sub'), undefined, [50, 50, 100, 'sub']],
  ];
  for (const [name, values, changed, after] of examples) {
    it(`${name}: ${four(values).join(', ')} (${changed ?? 'reading'})`, () => {
      expect(four(normalizeProblems(values, changed, defs))).toEqual(after);
    });
  }

  it('keeps the values valid for any change', () => {
    const steps = (from: number, to: number, step: number) =>
      Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);
    const numbers = [...steps(0, 100, 5), 49, 50, 51];
    const changes: (keyof MathSettings | undefined)[] = [
      'problems-min',
      'problems-max',
      'problems-result-max',
      'problems-ops',
      undefined,
    ];
    const within = (id: 'problems-min' | 'problems-max' | 'problems-result-max', n: number) =>
      n >= defs[id].min && n <= defs[id].max && Number.isInteger(n);
    const failures: string[] = [];
    for (const min of numbers) {
      for (const max of numbers) {
        for (const res of steps(10, 100, 5)) {
          for (const ops of ['add', 'sub', 'both'] as const) {
            for (const changed of changes) {
              const before = v(min, max, res, ops);
              const out = normalizeProblems(before, changed, defs);
              const [oMin, oMax, oRes, oOps] = four(out) as [number, number, number, ProblemOps];
              const kept =
                changed === 'problems-min'
                  ? oMin === Math.min(min, problemsMinCap(defs, ops))
                  : changed === 'problems-max'
                    ? oMax === max
                    : changed === 'problems-result-max'
                      ? oRes === res
                      : true;
              const ok =
                within('problems-min', oMin) &&
                within('problems-max', oMax) &&
                within('problems-result-max', oRes) &&
                oOps === ops &&
                oMin <= oMax &&
                hasProblem({ min: oMin, max: oMax, resultMax: oRes, ops: oOps }) &&
                kept &&
                normalizeProblems(out, undefined, defs) === out;
              if (!ok)
                failures.push(`${four(before).join(',')} ${changed} -> ${four(out).join(',')}`);
            }
          }
        }
      }
    }
    expect(failures.slice(0, 10)).toEqual([]);
  });

  it('uses the limits it is given (grade overrides)', () => {
    const narrow = {
      ...defs,
      'problems-result-max': { ...defs['problems-result-max'], max: 60 },
    };
    const out = normalizeProblems(v(40, 100, 60, 'add'), 'problems-min', narrow);
    expect(four(out)).toEqual([30, 100, 60, 'add']);
  });

  it('problemsMinCap is half the result max limit with addition, the own limit without', () => {
    expect(problemsMinCap(defs, 'add')).toBe(50);
    expect(problemsMinCap(defs, 'both')).toBe(50);
    expect(problemsMinCap(defs, 'sub')).toBe(100);
    const narrow = {
      ...defs,
      'problems-result-max': { ...defs['problems-result-max'], max: 60 },
    };
    expect(problemsMinCap(narrow, 'add')).toBe(30);
  });

  it('switching to addition moves the stored minimum', () => {
    const { settings, storage } = math({
      'hrave-uceni:math:problems-min': '70',
      'hrave-uceni:math:problems-ops': 'sub',
    });
    expect(settings.get('problems-min')).toBe(70);
    settings.set('problems-ops', 'add');
    expect(storage.get('hrave-uceni:math:problems-min')).toBe('50');
    expect(storage.get('hrave-uceni:math:problems-ops')).toBe('add');
    expect(settings.get('problems-result-max')).toBe(100);
    expect(storage.get('hrave-uceni:math:problems-result-max')).toBeNull();
  });
});

describe('coerce', () => {
  it('rounds and clamps numbers, falls back to defaults', () => {
    const def = { kind: 'number', min: 2, max: 6, default: 3 } as const;
    expect(coerce(def, 4.6)).toBe(5);
    expect(coerce(def, -1)).toBe(2);
    expect(coerce(def, Number.NaN)).toBe(3);
    expect(coerce({ kind: 'enum', options: [0, 2], default: 0 } as const, 3)).toBe(0);
  });
});

describe('subjectSettings', () => {
  it('gives one instance per grade and subject', () => {
    expect(subjectSettings('1', 'english')).toBe(subjectSettings('1', 'english'));
    expect(subjectSettings('1', 'english')).not.toBe(subjectSettings('2', 'english'));
    expect(subjectSettings('1', 'english').get('max-chain')).toBe(3);
  });

  it('stores each grade under its own keys (D2)', () => {
    subjectSettings('1', 'english').set('max-chain', 5);
    subjectSettings('2', 'english').set('max-chain', 4);
    expect(localStorage.getItem('hrave-uceni:grade-1:en:max-chain')).toBe('5');
    expect(localStorage.getItem('hrave-uceni:grade-2:en:max-chain')).toBe('4');
    expect(subjectSettings('1', 'english').get('max-chain')).toBe(5);
  });
});

describe('the real grade 2 math limits (D13)', () => {
  it('lift a stored cauldron max below 20 and default to 50', () => {
    const def = gradeSettingsDef('2', 'math');
    const storage = createStorage(() => undefined);
    storage.set('hrave-uceni:grade-2:math:cauldron-max', '5');
    const settings = new SubjectSettings(def, storage);
    expect(settings.get('cauldron-max')).toBe(20);
    expect(settings.def('pyramid-max')).toMatchObject({ min: 20, max: 100, default: 100 });
    expect(settings.def('cauldron-max')).toMatchObject({ min: 20, max: 100, default: 50 });
    storage.remove('hrave-uceni:grade-2:math:cauldron-max');
    expect(new SubjectSettings(def, storage).get('cauldron-max')).toBe(50);
  });
});

describe('choices with text options (Prvouka clock)', () => {
  const world = (seed: Record<string, string> = {}) => {
    const storage = createStorage(() => undefined);
    for (const [k, v] of Object.entries(seed)) storage.set(k, v);
    return { storage, settings: new SubjectSettings(gradeSettingsDef('2', 'world'), storage) };
  };

  it('default to setting the clock, quarter hours and 10 rounds', () => {
    const { settings } = world();
    expect(settings.get('clock-direction')).toBe('to-clock');
    expect(settings.get('clock-precision')).toBe(15);
    expect(settings.get('clock-count')).toBe(10);
    // The hour hand moves with the minutes as on a real clock; quarters said the school way.
    expect(settings.get('clock-hour-follows')).toBe(true);
    expect(settings.get('clock-wording')).toBe('quarters');
    expect(SUBJECT_SETTINGS.world.settings['clock-direction'].options).toEqual([
      'to-clock',
      'to-words',
      'mixed',
    ]);
  });

  it('read stored options under the grade key and reject unknown ones', () => {
    expect(
      world({
        'hrave-uceni:grade-2:world:clock-direction': 'mixed',
        'hrave-uceni:grade-2:world:clock-precision': '5',
      }).settings.all(),
    ).toMatchObject({ 'clock-direction': 'mixed', 'clock-precision': 5 });
    expect(
      world({
        'hrave-uceni:grade-2:world:clock-direction': 'sideways',
        'hrave-uceni:grade-2:world:clock-precision': '7',
      }).settings.all(),
    ).toMatchObject({ 'clock-direction': 'to-clock', 'clock-precision': 15 });
  });

  it('keep the hour hand and the school forms under the grade key', () => {
    const { settings, storage } = world({
      'hrave-uceni:grade-2:world:clock-hour-follows': 'false',
      'hrave-uceni:grade-2:world:clock-wording': 'quarters',
    });
    expect(settings.get('clock-hour-follows')).toBe(false);
    expect(settings.get('clock-wording')).toBe('quarters');
    settings.set('clock-hour-follows', true);
    settings.set('clock-wording', 'minutes');
    expect(storage.get('hrave-uceni:grade-2:world:clock-hour-follows')).toBe('true');
    expect(storage.get('hrave-uceni:grade-2:world:clock-wording')).toBe('minutes');
    expect(
      world({ 'hrave-uceni:grade-2:world:clock-wording': 'čtvrt' }).settings.get('clock-wording'),
    ).toBe('quarters');
  });

  it('store a chosen option as its text, and an unknown one as the default', () => {
    const { settings, storage } = world();
    settings.set('clock-direction', 'to-words');
    expect(storage.get('hrave-uceni:grade-2:world:clock-direction')).toBe('to-words');
    settings.set('clock-direction', 'nope' as never);
    expect(settings.get('clock-direction')).toBe('to-clock');
    expect(coerce({ kind: 'enum', options: ['a', 'b'], default: 'b' } as const, 'a')).toBe('a');
  });
});
