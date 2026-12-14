import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import { installFakes } from './fakes';

/**
 * Storage entries of one grade (D2, D4): `name` is `en:<setting>`, `math:<setting>`
 * or `custom-words`. No storage version, so they also combine with older seeds.
 */
export function gradeStorage(
  grade: string,
  entries: Record<string, string>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(entries).map(([name, value]) => [`hrave-uceni:grade-${grade}:${name}`, value]),
  );
}

/**
 * Small game sizes in grade 1, so play-throughs stay short. Each English size
 * differs, so a game reading the wrong setting fails a test.
 */
export const MINIMAL_SETTINGS: Record<string, string> = {
  // Grade 1 chosen, so / goes straight to it (the picker has its own tests).
  'hrave-uceni:grade': '1',
  ...gradeStorage('1', {
    'en:max-game': '3',
    'en:max-pexeso': '4',
    'en:max-chain': '2',
    'math:learn-count': '3',
    'math:cauldron-count': '1',
    'math:train-count': '3',
    // One pyramid where a test solves a single one (the rounds have their own tests).
    'math:pyramid-count': '1',
  }),
};

interface Options {
  /** localStorage entries written before the app starts (once per test). */
  storage: Record<string, string>;
  /** Substrings of error messages or failing URLs that a test expects. */
  allowedErrors: string[];
}

/**
 * Marker key so seeding happens once per test, not on every reload or new tab. It stays in
 * localStorage, outside the app's `hrave-uceni:` namespace; migrations must leave unknown keys alone.
 */
const SEEDED_KEY = '__e2e_seeded';

function watchPage(page: Page, problems: string[], allowed: (text: string) => boolean): void {
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    // Failed loads are reported with their URL by the response handler below.
    if (msg.text().startsWith('Failed to load resource')) return;
    if (!allowed(msg.text())) problems.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    if (!allowed(err.message)) problems.push(`page error: ${err.message}`);
  });
  page.on('requestfailed', (req) => {
    // Requests cut short by a navigation or reload are not failures of the app. This also
    // ignores fetches the app aborts on purpose; a broken request fails with another code.
    if (req.failure()?.errorText === 'net::ERR_ABORTED') return;
    if (!allowed(req.url())) problems.push(`request failed: ${req.url()}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !allowed(res.url())) {
      problems.push(`HTTP ${res.status()}: ${res.url()}`);
    }
  });
}

export const test = base.extend<Options & { context: BrowserContext }>({
  storage: [MINIMAL_SETTINGS, { option: true }],
  allowedErrors: [[], { option: true }],

  // Everything is installed on the context, so new tabs behave like the first one.
  context: async ({ context, storage, allowedErrors }, use) => {
    const problems: string[] = [];
    const allowed = (text: string) => allowedErrors.some((a) => text.includes(a));

    // The fonts are self-hosted (static/fonts): a request to Google Fonts is a regression.
    await context.route(/fonts\.(googleapis|gstatic)\.com/, (route) => {
      problems.push(`external font request: ${route.request().url()}`);
      return route.abort();
    });
    // Accounts plan, A2: logged out, the app never calls the API. A test of the
    // account answers /api/ itself with page.route (fakeApi in accounts.spec.ts), which
    // comes before this.
    await context.route('**/api/**', (route) => {
      problems.push(`API request without a fake API: ${route.request().url()}`);
      return route.fulfill({ status: 404, body: '' });
    });
    await context.addInitScript(installFakes);
    // Before any page loads. A test may install it again with a start time (Date.now()).
    // The page clock, before the app starts: time flows as usual, and a test skips the
    // app's pauses with `skipPause` (play.ts) instead of waiting them out.
    await context.clock.install();
    await context.addInitScript(
      ({ entries, marker }) => {
        // Runs in every frame, including about:blank where storage is denied.
        if (!location.protocol.startsWith('http')) return;
        // A test may block storage with its own init script; seeding then simply does nothing.
        try {
          if (localStorage.getItem(marker)) return;
          localStorage.setItem(marker, '1');
          for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
        } catch {
          // storage blocked
        }
      },
      { entries: storage, marker: SEEDED_KEY },
    );

    context.pages().forEach((page) => watchPage(page, problems, allowed));
    context.on('page', (page) => watchPage(page, problems, allowed));

    await use(context);

    expect(problems, 'unexpected errors in the browser').toEqual([]);
  },
});

export { expect };

/** Paths of audio files the app played, in order. */
export function audioLog(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __audioLog: string[] }).__audioLog);
}

/** Texts Web Speech said (the fallback when an audio file fails), in order. */
export function synthLog(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __synthLog: string[] }).__synthLog);
}

/**
 * The sound effects (src/lib/audio/effects.ts) by their notes: sorted MIDI
 * numbers of every oscillator, overtones (two octaves up) included. Written
 * out here, not imported, so a changed effect fails the tests.
 */
const EFFECT_NOTES: Record<string, number[]> = {
  correct: [76, 79, 84, 100, 103, 108],
  wrong: [69, 72, 93, 96],
  finish: [72, 72, 72, 76, 79, 79, 84],
  hoot: [64, 67],
  cheer: [72, 76, 79, 84],
  twinkle: [88, 93, 100, 105],
  boogie: [60, 64, 67, 67, 72, 76],
  whirl: [67, 71, 74, 74, 79, 79, 83],
};

/** Names of the effects the app played, in order; an unknown one as its notes. */
export async function effectLog(page: Page): Promise<string[]> {
  const played = await page.evaluate(
    () => (window as unknown as { __effectLog: number[][] }).__effectLog,
  );
  return played.map(
    (notes) =>
      Object.keys(EFFECT_NOTES).find((name) => EFFECT_NOTES[name].join() === notes.join()) ??
      `unknown ${notes.join(' ')}`,
  );
}

interface RecognitionControl {
  say(...alternatives: string[]): void;
  fail(error: string): void;
}

/** Simulates the child speaking into the microphone (Speech game). */
export function say(page: Page, ...alternatives: string[]): Promise<void> {
  return page.evaluate((alts) => {
    (window as unknown as { __recognition: RecognitionControl }).__recognition.say(...alts);
  }, alternatives);
}

/** Simulates a recognition error such as 'no-speech' or 'not-allowed'. */
export function failRecognition(page: Page, error: string): Promise<void> {
  return page.evaluate((code) => {
    (window as unknown as { __recognition: RecognitionControl }).__recognition.fail(code);
  }, error);
}
