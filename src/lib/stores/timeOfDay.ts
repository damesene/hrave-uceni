import { writable, derived } from 'svelte/store';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';
export type ThemePreference = 'auto' | TimeOfDay;

const STORAGE_KEY = 'hrave-uceni:theme';

function getAutoTimeOfDay(): TimeOfDay {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 19) return 'evening';
  return 'night';
}

function loadPreference(): ThemePreference {
  if (typeof localStorage === 'undefined') return 'auto';
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'morning' || saved === 'afternoon' || saved === 'evening' || saved === 'night')
    return saved;
  return 'auto';
}

export const themePreference = writable<ThemePreference>(loadPreference());

themePreference.subscribe((pref) => {
  if (typeof localStorage !== 'undefined') {
    if (pref === 'auto') {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, pref);
    }
  }
});

export const timeOfDay = derived(themePreference, (pref) =>
  pref === 'auto' ? getAutoTimeOfDay() : pref,
);
