// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The Pyramid played in rounds: a pill per pyramid (right when solved with no
 * wrong cell at any check), every cell found wrong a mistake, and at the end
 * the result over every cell, recorded and shown with its medal.
 */
const recorded = vi.hoisted(() => ({
  answers: [] as { item: string; right: boolean; round: unknown; given: unknown }[],
  results: [] as unknown[],
}));

vi.mock('#lib/state/recorder.js', () => ({
  gameRecorder: () => {
    const rounds = new Set<unknown>();
    return {
      recordAnswer: (item: string, right: boolean, round: unknown, given: unknown) => {
        if (!rounds.has(round)) recorded.answers.push({ item, right, round, given });
        rounds.add(round);
      },
      recordPractice: () => {},
      recordGame: (result: unknown) => recorded.results.push(result),
    };
  },
}));
vi.mock('#lib/audio/effects.js', () => ({ playEffect: async () => 'done' }));

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
})) as unknown as typeof window.matchMedia;
// GameDone scrolls itself into view.
Element.prototype.scrollIntoView = () => {};

const { default: Pyramid } = await import('./Pyramid.svelte');

let app: ReturnType<typeof mount> | undefined;
beforeEach(() => {
  vi.useFakeTimers();
  recorded.answers = [];
  recorded.results = [];
});
afterEach(() => {
  if (app) unmount(app);
  app = undefined;
  document.body.innerHTML = '';
  vi.useRealTimers();
});

const one = (id: string) => document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const all = (id: string) => [
  ...document.body.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`),
];
const pills = () => all('progress-pill').map((p) => p.dataset.state);

function click(el: HTMLElement | null) {
  el!.click();
  flushSync();
}

/** Writes every open cell: its answer, or `wrong(answer)` for the cells listed. */
function fill(wrongCells: number[] = []) {
  all('pyramid-cell').forEach((cell, i) => {
    const answer = Number(cell.dataset.answer);
    const typed = wrongCells.includes(i) ? answer + 1 : answer;
    click(all('pyramid-cell')[i]);
    for (const d of String(typed)) click(one(`numpad-${d}`));
    click(one('numpad-confirm'));
  });
}

/** Rewrites cell `i` with its answer. */
function fix(i: number) {
  const cell = all('pyramid-cell')[i];
  click(cell);
  for (const d of cell.dataset.answer!) click(one(`numpad-${d}`));
  click(one('numpad-confirm'));
}

function start(count: number) {
  app = mount(Pyramid, {
    target: document.body,
    props: {
      kind: 'addition',
      maxNum: 20,
      difficulty: 0,
      noDuplicates: true,
      count,
      onexit: () => {},
    },
  });
  flushSync();
}

describe('Pyramid rounds', () => {
  it('a pill per pyramid; a mistake marks it wrong, the next one solved right', async () => {
    start(2);
    expect(pills()).toEqual(['current', 'future']);
    const open = all('pyramid-cell').length;
    expect(open).toBe(6);

    fill([0]);
    click(one('pyramid-check'));
    expect(pills()).toEqual(['wrong', 'future']);
    expect(one('pyramid-game')!.dataset.phase).toBe('playing');

    // Fixed: solved, "Správně", then the next pyramid after a pause.
    fix(0);
    click(one('pyramid-check'));
    expect(one('pyramid-game')!.dataset.phase).toBe('solved');
    expect(one('pyramid-feedback')!.textContent).toContain('Správně');
    await vi.advanceTimersByTimeAsync(1300);
    flushSync();
    expect(one('pyramid-game')!.dataset.phase).toBe('playing');
    expect(pills()).toEqual(['wrong', 'current']);

    fill();
    click(one('pyramid-check'));
    expect(one('pyramid-game')!.dataset.phase).toBe('done');
    expect(pills()).toEqual(['wrong', 'right']);
    // 12 cells, 1 mistake: 11 / 12 = 91 %, gold.
    expect(recorded.results).toEqual([{ correct: 11, total: 12, mode: 'score' }]);
    expect(one('done-medal')!.dataset.reaction).toBe('gold');
    expect(one('done-score')!.textContent).toBe('91 %');
    expect(one('done-label')!.textContent).toBe('1 oprava z 12 políček');
  });

  it('counts a cell again only when it is wrong again', () => {
    start(1);
    fill([0, 1]);
    click(one('pyramid-check'));
    // Changed, still wrong: one more; the other one fixed.
    const cell = all('pyramid-cell')[0];
    click(cell);
    for (const d of String(Number(cell.dataset.answer) + 2)) click(one(`numpad-${d}`));
    click(one('numpad-confirm'));
    fix(1);
    click(one('pyramid-check'));
    fix(0);
    click(one('pyramid-check'));
    expect(one('pyramid-game')!.dataset.phase).toBe('done');
    // 6 cells, 3 mistakes: 50 %, bronze.
    expect(recorded.results).toEqual([{ correct: 3, total: 6, mode: 'score' }]);
    expect(one('done-label')!.textContent).toBe('3 opravy z 6 políček');
    expect(one('done-medal')!.dataset.reaction).toBe('bronze');
  });

  it('without a mistake: "Bez chyby!" and three stars', () => {
    start(1);
    fill();
    click(one('pyramid-check'));
    expect(one('done-score')!.textContent).toBe('Bez chyby!');
    expect(one('done-label')!.textContent).toBe('Všech 6 políček napoprvé');
    expect(pills()).toEqual(['right']);
  });

  it('records each cell once per pyramid, at its first check, with what was typed', async () => {
    start(2);
    fill([0]);
    click(one('pyramid-check'));
    fix(0);
    click(one('pyramid-check'));
    await vi.advanceTimersByTimeAsync(1300);
    flushSync();
    fill();
    click(one('pyramid-check'));
    expect(recorded.answers).toHaveLength(12);
    expect(new Set(recorded.answers.map((a) => a.round)).size).toBe(12);
    const wrong = recorded.answers.filter((a) => !a.right);
    expect(wrong).toHaveLength(1);
    expect(typeof wrong[0].given).toBe('string');
  });

  it('"Hrát znovu" starts over: new pills, nothing counted', () => {
    start(1);
    fill([0]);
    click(one('pyramid-check'));
    fix(0);
    click(one('pyramid-check'));
    click(one('done-restart'));
    expect(pills()).toEqual(['current']);
    fill();
    click(one('pyramid-check'));
    expect(recorded.results.at(-1)).toEqual({ correct: 6, total: 6, mode: 'score' });
  });
});
