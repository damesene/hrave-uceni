import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { timeOfDayAt } from './theme.svelte.js';

/** The inline script of app.html that sets the theme before the app starts. */
const html = readFileSync(join(import.meta.dirname, '..', '..', 'app.html'), 'utf8');
const script = html.match(/<body[^>]*>\s*<script>([\s\S]*?)<\/script>/)![1];

function bootTheme(stored: string | null, hours: number, blocked = false): string {
  const classes: string[] = [];
  const RealDate = Date;
  class FakeDate extends RealDate {
    getHours() {
      return hours;
    }
  }
  const storage = {
    getItem: () => {
      if (blocked) throw new Error('blocked');
      return stored;
    },
  };
  new Function('document', 'localStorage', 'Date', script)(
    { body: { classList: { add: (c: string) => classes.push(c) } } },
    storage,
    FakeDate,
  );
  return classes.join(' ');
}

describe('theme before the first paint (app.html)', () => {
  it('follows the time of day as the app does', () => {
    for (let h = 0; h < 24; h++) {
      const date = new Date(2026, 0, 1, h);
      expect(bootTheme(null, h), `${h}:00`).toBe(timeOfDayAt(date));
      expect(bootTheme('auto', h), `${h}:00 auto`).toBe(timeOfDayAt(date));
    }
  });

  it('takes a stored theme, and ignores anything else or blocked storage', () => {
    for (const t of ['morning', 'afternoon', 'evening', 'night']) expect(bootTheme(t, 10)).toBe(t);
    expect(bootTheme('"night"', 10)).toBe('morning');
    expect(bootTheme(null, 22, true)).toBe('night');
  });
});
