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
  store.subscribe(v => {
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
  store.subscribe(v => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, String(v));
  });
  return store;
}

export const MATH_PYRAMID_LIMITS = { min: 10, max: 100, default: 20 };
export const mathPyramidMax = createPersistedNumber('hrave-uceni:math:pyramid-max', MATH_PYRAMID_LIMITS.default);

export const MATH_PYRAMID_DIFFICULTY_LIMITS = { min: 0, max: 5, default: 0 };
export const mathPyramidDifficulty = createPersistedNumber('hrave-uceni:math:pyramid-difficulty', MATH_PYRAMID_DIFFICULTY_LIMITS.default);

export const mathPyramidNoDuplicates = createPersistedBoolean('hrave-uceni:math:pyramid-no-duplicates', true);
