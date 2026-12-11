// @vitest-environment jsdom
import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { normalizeTrain, SUBJECT_SETTINGS } from '#lib/curriculum/settings.js';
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
