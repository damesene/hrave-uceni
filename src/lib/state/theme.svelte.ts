import { createSubscriber } from 'svelte/reactivity';
import { oneOf, persisted } from './persisted.svelte.js';
import { KEY_PREFIX } from './storage.js';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';
export type ThemePreference = 'auto' | TimeOfDay;

export function timeOfDayAt(date: Date): TimeOfDay {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 19) return 'evening';
  return 'night';
}

/** How often `auto` looks at the clock again. */
export const AUTO_THEME_INTERVAL_MS = 60_000;

const preference = persisted<ThemePreference>(`${KEY_PREFIX}theme`, {
  parse: oneOf('auto', 'morning', 'afternoon', 'evening', 'night'),
  default: 'auto',
});

// While something reactive reads the theme in `auto`, the clock is checked
// every minute, so the sky follows the time of day without a reload.
const clock = createSubscriber((update) => {
  const id = setInterval(update, AUTO_THEME_INTERVAL_MS);
  return () => clearInterval(id);
});

export const theme = {
  get preference(): ThemePreference {
    return preference.value;
  },
  set preference(value: ThemePreference) {
    preference.value = value;
  },
  get timeOfDay(): TimeOfDay {
    const pref = preference.value;
    if (pref !== 'auto') return pref;
    clock();
    // A plain Date is right here: it is read once, and `clock` drives the re-evaluation.
    // eslint-disable-next-line svelte/prefer-svelte-reactivity
    return timeOfDayAt(new Date());
  },
};
