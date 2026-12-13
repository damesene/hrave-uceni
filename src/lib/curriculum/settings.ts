import type {
  SettingDefs,
  SettingValue,
  SettingValues,
  SubjectSettingsDef,
  WidenedDefs,
} from './types.js';

const englishSettings = {
  /** Words in Quiz, True/False and Speech. */
  'max-game': { kind: 'number', min: 3, max: 20, default: 10 },
  /** Pairs in Pexeso. */
  'max-pexeso': { kind: 'number', min: 3, max: 12, default: 6 },
  /** Cards in Memory Chain. */
  'max-chain': { kind: 'number', min: 2, max: 6, default: 3 },
} as const satisfies SettingDefs;

const mathSettings = {
  'pyramid-max': { kind: 'number', min: 10, max: 100, default: 20 },
  'pyramid-difficulty': { kind: 'number', min: 0, max: 5, default: 0 },
  'pyramid-no-duplicates': { kind: 'boolean', default: true },
  /** Pyramids in a game: each one a round. */
  'pyramid-count': { kind: 'number', min: 1, max: 10, default: 3 },
  'learn-max': { kind: 'number', min: 5, max: 20, default: 10 },
  'learn-count': { kind: 'number', min: 3, max: 20, default: 10 },
  'cauldron-max': { kind: 'number', min: 5, max: 100, default: 20 },
  'cauldron-count': { kind: 'number', min: 1, max: 10, default: 5 },
  /** Ingredients per recipe; 0 = any. */
  'cauldron-ings': { kind: 'enum', options: [0, 2, 3, 4], default: 0 },
  'train-min': { kind: 'number', min: 2, max: 20, default: 5 },
  'train-max': { kind: 'number', min: 5, max: 20, default: 20 },
  'train-count': { kind: 'number', min: 3, max: 15, default: 5 },
  /** Příklady: smallest and largest operand, largest result (sum or difference). */
  'problems-min': { kind: 'number', min: 0, max: 100, default: 10 },
  'problems-max': { kind: 'number', min: 0, max: 100, default: 100 },
  'problems-result-max': { kind: 'number', min: 10, max: 100, default: 100 },
  /** Příklady: addition, subtraction, or each round at random. */
  'problems-ops': { kind: 'enum', options: ['add', 'sub', 'both'], default: 'both' },
  'problems-count': { kind: 'number', min: 3, max: 20, default: 10 },
} as const satisfies SettingDefs;

const worldSettings = {
  /** Kolik je hodin?: set the clock from words, write the time in words, or each round at random. */
  'clock-direction': {
    kind: 'enum',
    options: ['to-clock', 'to-words', 'mixed'],
    default: 'to-clock',
  },
  /** Minutes between the times asked: whole hours, half hours, quarters, five minutes. */
  'clock-precision': { kind: 'enum', options: [60, 30, 15, 5], default: 15 },
  'clock-count': { kind: 'number', min: 3, max: 20, default: 10 },
  /** The hour hand moves on with the minutes like a real clock; off, it points exactly at the hour. */
  'clock-hour-follows': { kind: 'boolean', default: true },
  /** "Zápis času": hours and minutes, or čtvrt, půl, tři čtvrtě on the quarters. */
  'clock-wording': { kind: 'enum', options: ['minutes', 'quarters'], default: 'quarters' },
} as const satisfies SettingDefs;

export type EnglishSettings = typeof englishSettings;
export type MathSettings = typeof mathSettings;
export type WorldSettings = typeof worldSettings;
export type CauldronIngredientCount = SettingValue<MathSettings['cauldron-ings']>;
export type ProblemOps = SettingValue<MathSettings['problems-ops']>;

/**
 * Train: min ≤ max. The value just changed wins; the other follows it (min
 * raised above max lifts max, max lowered below min lowers min). When only
 * reading stored values, min follows max.
 */
export function normalizeTrain(
  values: SettingValues<MathSettings>,
  changed: keyof MathSettings | undefined,
  defs: WidenedDefs<MathSettings>,
): SettingValues<MathSettings> {
  const min = values['train-min'];
  const max = values['train-max'];
  if (min <= max) return values;
  const { min: lowest } = defs['train-min'];
  const { max: highest } = defs['train-max'];
  if (changed === 'train-min') {
    const lifted = Math.min(min, highest);
    return { ...values, 'train-max': lifted, 'train-min': Math.min(min, lifted) };
  }
  const lowered = Math.max(max, lowest);
  return { ...values, 'train-min': lowered, 'train-max': Math.max(max, lowered) };
}

/** The highest smallest number the menu offers: with addition, half the largest result's limit. */
export function problemsMinCap(
  defs: Pick<WidenedDefs<MathSettings>, 'problems-min' | 'problems-result-max'>,
  ops: ProblemOps,
): number {
  const own = defs['problems-min'].max;
  return ops === 'sub' ? own : Math.min(own, Math.floor(defs['problems-result-max'].max / 2));
}

/**
 * Příklady: min ≤ max, and with addition on (`add`, `both`) 2 · min ≤ result
 * max, so every game has a problem. The value just changed wins: raising min
 * or switching addition on lifts the result max (min is capped when that is
 * at its limit, see `problemsMinCap`), lowering the result max lowers min,
 * min above max moves the other one as in Train. Reading stored values only
 * lowers min. Never changes the operations.
 */
export function normalizeProblems(
  values: SettingValues<MathSettings>,
  changed: keyof MathSettings | undefined,
  defs: WidenedDefs<MathSettings>,
): SettingValues<MathSettings> {
  let min = values['problems-min'];
  let max = values['problems-max'];
  let res = values['problems-result-max'];
  const addOn = values['problems-ops'] !== 'sub';
  // A first, so a capped min is final before B lifts max.
  if (addOn && 2 * min > res) {
    if (changed === 'problems-min' || changed === 'problems-ops') {
      res = Math.min(2 * min, defs['problems-result-max'].max);
      if (2 * min > res) min = Math.floor(res / 2);
    } else {
      min = Math.floor(res / 2);
    }
  }
  // B: only lowers min unless min was just raised, so A still holds.
  if (min > max) {
    if (changed === 'problems-min') {
      max = Math.min(min, defs['problems-max'].max);
      min = Math.min(min, max);
    } else {
      min = Math.max(max, defs['problems-min'].min);
      max = Math.max(max, min);
    }
  }
  if (
    min === values['problems-min'] &&
    max === values['problems-max'] &&
    res === values['problems-result-max']
  ) {
    return values;
  }
  return { ...values, 'problems-min': min, 'problems-max': max, 'problems-result-max': res };
}

export const SUBJECT_SETTINGS = {
  english: { keyPrefix: 'en', settings: englishSettings },
  math: {
    keyPrefix: 'math',
    settings: mathSettings,
    groups: [
      { keys: ['train-min', 'train-max'], normalize: normalizeTrain },
      {
        keys: ['problems-min', 'problems-max', 'problems-result-max', 'problems-ops'],
        normalize: normalizeProblems,
      },
    ],
  },
  world: { keyPrefix: 'world', settings: worldSettings },
} as const satisfies {
  english: SubjectSettingsDef<EnglishSettings>;
  math: SubjectSettingsDef<MathSettings>;
  world: SubjectSettingsDef<WorldSettings>;
};
