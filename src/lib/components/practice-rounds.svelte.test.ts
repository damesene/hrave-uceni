// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Word } from '#lib/content/types.js';

/**
 * The optional fixed rounds of the Quiz, Příklady and the clock (practice,
 * accounts plan A13): the rounds asked are exactly the ones given, recorded
 * as practice, and the end goes to the page. Without them every game plays
 * as before (its own rounds, its own variant, its own done screen).
 */
const recorded = vi.hoisted(() => ({
  games: [] as { game: string; variant?: string }[],
  answers: [] as { item: string; right: boolean }[],
  ends: 0,
}));

vi.mock('#lib/state/recorder.js', () => ({
  gameRecorder: (game: string, variant?: string) => {
    recorded.games.push({ game, variant });
    const rounds = new Set<unknown>();
    return {
      // First tries only, as the real recorder.
      recordAnswer: (item: string, right: boolean, round: unknown) => {
        if (!rounds.has(round)) recorded.answers.push({ item, right });
        rounds.add(round);
      },
      recordPractice: () => {},
      recordGame: () => recorded.ends++,
    };
  },
}));
vi.mock('#lib/speech/tts.js', () => ({
  speakWord: async () => 'done',
  speakText: async () => 'done',
  cancelSpeech: () => {},
}));
vi.mock('#lib/audio/effects.js', () => ({ playEffect: async () => 'done' }));

// jsdom has no matchMedia (svelte/motion reads it on import): nothing matches.
window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
})) as unknown as typeof window.matchMedia;

const { default: Quiz } = await import('./Quiz.svelte');
const { default: ProblemsGame } = await import('./ProblemsGame.svelte');
const { default: ClockGame } = await import('./ClockGame.svelte');

const word = (id: string, en: string, cz: string): Word => ({ id, en, cz, emoji: '🙂', ipa: '' });
const WORDS = [
  word('cat', 'cat', 'kočka'),
  word('dog', 'dog', 'pes'),
  word('sun', 'sun', 'slunce'),
  word('tree', 'tree', 'strom'),
  word('book', 'book', 'kniha'),
  word('milk', 'milk', 'mléko'),
];
const [cat, dog] = WORDS;

const mounted: ReturnType<typeof mount>[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  recorded.games = [];
  recorded.answers = [];
  recorded.ends = 0;
});
afterEach(() => {
  while (mounted.length) unmount(mounted.pop()!);
  document.body.innerHTML = '';
  vi.useRealTimers();
});

function render<P extends Record<string, unknown>>(component: unknown, props: P): HTMLElement {
  const target = document.createElement('div');
  document.body.append(target);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mounted.push(mount(component as any, { target, props }));
  flushSync();
  return target;
}

const q = (root: HTMLElement, testid: string) =>
  root.querySelector<HTMLElement>(`[data-testid="${testid}"]`);
const progressText = (root: HTMLElement) =>
  root.querySelector('[role="progressbar"]')?.getAttribute('aria-valuetext') ?? '';

function key(k: string) {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  flushSync();
}

async function pass(ms = 4000) {
  await vi.advanceTimersByTimeAsync(ms);
  flushSync();
}

describe('Quiz', () => {
  it('without rounds: its own round from the words, the setting language, the word set recorded', () => {
    const root = render(Quiz, { words: WORDS, maxWords: 4, wordSet: 'unit1', onfinish: () => {} });
    expect(progressText(root)).toContain('z 4');
    expect(q(root, 'quiz-question')!.textContent).toContain('Jak se řekne anglicky');
    expect(recorded.games).toEqual([{ game: 'english:quiz', variant: 'unit1' }]);
  });

  it('with rounds: exactly these questions, each in its language, recorded as practice', async () => {
    const onfinish = vi.fn();
    const root = render(Quiz, {
      words: WORDS,
      rounds: [
        { word: cat, primary: 'cs' },
        { word: dog, primary: 'en' },
      ],
      onfinish,
    });
    expect(recorded.games).toEqual([{ game: 'english:quiz', variant: 'practice' }]);
    expect(progressText(root)).toContain('z 2');
    const question = () => q(root, 'quiz-question')!;
    expect(question().dataset.word).toBe('cat');
    expect(question().textContent).toContain('Jak se řekne anglicky');
    expect(question().textContent).toContain('kočka');

    /** Taps an option twice (preview, confirm): `id`, or `not:<id>` for any other one. */
    const answer = (id: string) => {
      const option = id.startsWith('not:')
        ? root.querySelector<HTMLElement>(
            `[data-testid="quiz-option"]:not([data-word="${id.slice(4)}"])`,
          )!
        : root.querySelector<HTMLElement>(`[data-testid="quiz-option"][data-word="${id}"]`)!;
      option.click();
      flushSync();
      option.click();
      flushSync();
    };
    answer('cat');
    expect(recorded.answers).toEqual([{ item: 'en:cat:cs-en', right: true }]);
    await pass();
    expect(question().dataset.word).toBe('dog');
    expect(question().textContent).toContain('Jak se řekne česky');
    expect(question().textContent).toContain('dog');
    // English shown: the options are Czech.
    expect(
      root.querySelector('[data-testid="quiz-option"][data-word="dog"]')!.textContent,
    ).toContain('PES');
    answer('not:dog');
    expect(recorded.answers.at(-1)).toEqual({ item: 'en:dog:en-cs', right: false });
    await pass();
    expect(onfinish).toHaveBeenCalledWith({ correct: 1, total: 2, mode: 'score' });
    expect(recorded.ends).toBe(1);
  });
});

describe('Příklady', () => {
  const range = { min: 1, max: 9, resultMax: 18, ops: 'add' as const };

  it('without rounds: count problems in the range, no variant, its own done screen', () => {
    const root = render(ProblemsGame, { range, count: 3, onexit: () => {} });
    expect(progressText(root)).toContain('z 3');
    expect(recorded.games).toEqual([{ game: 'math:problems', variant: undefined }]);
  });

  it('with rounds: these problems in order, recorded as practice, the end to the page', async () => {
    const onfinish = vi.fn();
    const root = render(ProblemsGame, {
      rounds: [
        { op: 'add', a: 7, b: 8, answer: 15 },
        { op: 'sub', a: 15, b: 9, answer: 6 },
      ],
      onfinish,
      onexit: () => {},
    });
    expect(recorded.games).toEqual([{ game: 'math:problems', variant: 'practice' }]);
    expect(progressText(root)).toContain('z 2');
    const problem = () => q(root, 'problems-problem')!.dataset;
    expect([problem().a, problem().op, problem().b]).toEqual(['7', 'add', '8']);
    key('1');
    key('5');
    key('Enter');
    await pass(1200);
    expect([problem().a, problem().op, problem().b]).toEqual(['15', 'sub', '9']);
    key('5');
    key('Enter');
    key('Backspace');
    key('6');
    key('Enter');
    await pass(1200);
    expect(recorded.answers).toEqual([
      { item: 'math:7+8', right: true },
      { item: 'math:15-9', right: false },
    ]);
    expect(onfinish).toHaveBeenCalledWith({ correct: 1, total: 2, mode: 'score' });
    expect(q(root, 'done-screen')).toBeNull();
  });
});

describe('the clock', () => {
  const settings = { follows: true, wording: 'minutes' as const, onexit: () => {} };

  it('without rounds: its kind, count and variant as before', () => {
    const root = render(ClockGame, {
      ...settings,
      kind: 'analog',
      direction: 'to-words',
      precision: 15,
      count: 4,
    });
    expect(progressText(root)).toContain('z 4');
    expect(q(root, 'clock-dial')).not.toBeNull();
    expect(recorded.games).toEqual([{ game: 'world:clock', variant: 'analog' }]);
  });

  it('with rounds: each round its own clock and task, recorded as practice', async () => {
    const onfinish = vi.fn();
    const root = render(ClockGame, {
      ...settings,
      rounds: [
        { kind: 'digital', task: 'to-clock', time: { hours: 9, minutes: 30 } },
        { kind: 'analog', task: 'to-words', time: { hours: 3, minutes: 15 } },
      ],
      onfinish,
    });
    expect(recorded.games).toEqual([{ game: 'world:clock', variant: 'practice' }]);
    const game = () => q(root, 'clock-game')!.dataset;
    expect([game().task, game().time]).toEqual(['to-clock', '9:30']);
    expect(q(root, 'clock-dial')).toBeNull();
    for (const k of ['9', 'Enter', '3', '0', 'Enter']) key(k);
    await pass(1200);
    expect([game().task, game().time]).toEqual(['to-words', '3:15']);
    expect(q(root, 'clock-dial')).not.toBeNull();
    // A 3 is a whole hour: the minutes come next by themselves.
    for (const k of ['3', '1', '5', 'Enter']) key(k);
    await pass(1200);
    expect(recorded.answers).toEqual([
      { item: 'clock:digital:to-clock:half', right: true },
      { item: 'clock:analog:to-words:quarter', right: true },
    ]);
    expect(onfinish).toHaveBeenCalledWith({ correct: 2, total: 2, mode: 'score' });
  });
});
