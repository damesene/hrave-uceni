import { writable } from 'svelte/store';

export const MATH_BASE = '/math';

export function mathUrl(...segments: string[]): string {
  return MATH_BASE + (segments.length ? '/' + segments.join('/') : '');
}

function createPersistedBoolean(key: string, defaultValue: boolean) {
  let initial = defaultValue;
  if (typeof localStorage !== 'undefined') {
    const stored = localStorage.getItem(key);
    if (stored !== null) initial = stored === 'true';
  }
  const store = writable<boolean>(initial);
  store.subscribe((v) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, String(v));
  });
  return store;
}

function createPersistedNumber(key: string, defaultValue: number) {
  let initial = defaultValue;
  if (typeof localStorage !== 'undefined') {
    const stored = localStorage.getItem(key);
    if (stored !== null) {
      const n = Number(stored);
      if (!isNaN(n)) initial = n;
    }
  }
  const store = writable<number>(initial);
  store.subscribe((v) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, String(v));
  });
  return store;
}

export const MATH_PYRAMID_LIMITS = { min: 10, max: 100, default: 20 };
export const mathPyramidMax = createPersistedNumber(
  'hrave-uceni:math:pyramid-max',
  MATH_PYRAMID_LIMITS.default,
);

export const MATH_PYRAMID_DIFFICULTY_LIMITS = { min: 0, max: 5, default: 0 };
export const mathPyramidDifficulty = createPersistedNumber(
  'hrave-uceni:math:pyramid-difficulty',
  MATH_PYRAMID_DIFFICULTY_LIMITS.default,
);

export const mathPyramidNoDuplicates = createPersistedBoolean(
  'hrave-uceni:math:pyramid-no-duplicates',
  true,
);

export const MATH_LEARN_MAX_LIMITS = { min: 5, max: 20, default: 10 };
export const mathLearnMax = createPersistedNumber(
  'hrave-uceni:math:learn-max',
  MATH_LEARN_MAX_LIMITS.default,
);

export const MATH_LEARN_COUNT_LIMITS = { min: 3, max: 20, default: 10 };
export const mathLearnCount = createPersistedNumber(
  'hrave-uceni:math:learn-count',
  MATH_LEARN_COUNT_LIMITS.default,
);

export const MATH_CAULDRON_MAX_LIMITS = { min: 5, max: 100, default: 20 };
export const mathCauldronMax = createPersistedNumber(
  'hrave-uceni:math:cauldron-max',
  MATH_CAULDRON_MAX_LIMITS.default,
);

export const MATH_CAULDRON_COUNT_LIMITS = { min: 1, max: 10, default: 5 };
export const mathCauldronCount = createPersistedNumber(
  'hrave-uceni:math:cauldron-count',
  MATH_CAULDRON_COUNT_LIMITS.default,
);

export const MATH_CAULDRON_ING_OPTIONS = [0, 2, 3, 4] as const;
export type MathCauldronIngFilter = 0 | 2 | 3 | 4;
export const mathCauldronIngFilter = createPersistedNumber(
  'hrave-uceni:math:cauldron-ings',
  0,
) as ReturnType<typeof createPersistedNumber> & { set(v: MathCauldronIngFilter): void };

export const MATH_TRAIN_MAX_LIMITS = { min: 5, max: 20, default: 20 };
export const mathTrainMax = createPersistedNumber(
  'hrave-uceni:math:train-max',
  MATH_TRAIN_MAX_LIMITS.default,
);

export const MATH_TRAIN_MIN_LIMITS = { min: 2, max: 20, default: 5 };
export const mathTrainMin = createPersistedNumber(
  'hrave-uceni:math:train-min',
  MATH_TRAIN_MIN_LIMITS.default,
);

export const MATH_TRAIN_COUNT_LIMITS = { min: 3, max: 15, default: 5 };
export const mathTrainCount = createPersistedNumber(
  'hrave-uceni:math:train-count',
  MATH_TRAIN_COUNT_LIMITS.default,
);
