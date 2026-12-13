// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { Word } from '#lib/content/types.js';
import { emptyFeeder } from '#lib/nest/feeder.js';
import { nestAlbumPages } from '#lib/nest/album.js';
import { emptyWishes } from '#lib/nest/wishes.js';
import { ALBUM_LEGENDS, albumLegend, type LegendItem, type Sticker } from '#lib/progress/album.js';
import AlbumStickers from './AlbumStickers.svelte';

const mounted: ReturnType<typeof mount>[] = [];
afterEach(() => {
  while (mounted.length) unmount(mounted.pop()!);
  document.body.innerHTML = '';
});

function render(
  stickers: Sticker[],
  words?: Map<string, Word>,
  legend: readonly LegendItem[] = ALBUM_LEGENDS.learning,
) {
  mounted.push(mount(AlbumStickers, { target: document.body, props: { stickers, words, legend } }));
  flushSync();
  return document.body;
}

const word = (id: string): Word => ({ id, en: id, cz: id, emoji: '🖊️', ipa: 'pen' });
const sticker = (id: string, over: Partial<Sticker> = {}): Sticker => ({
  id: `en:${id}`,
  face: '🖊️',
  caption: id,
  label: id,
  word: id,
  state: 'new',
  brave: false,
  ...over,
});

describe('AlbumStickers', () => {
  it('draws each state with its name, 🔁 and 🦁 as badges', () => {
    const body = render([
      sticker('pen', { state: 'known', brave: true }),
      sticker('bag', { state: 'due' }),
      sticker('book', { state: 'learning' }),
      sticker('chair'),
    ]);
    const cells = [...body.querySelectorAll('[data-testid="album-sticker"]')];
    expect(cells.map((c) => c.getAttribute('data-state'))).toEqual([
      'known',
      'due',
      'learning',
      'new',
    ]);
    expect(cells[0].querySelector('[aria-label]')!.getAttribute('aria-label')).toBe(
      'pen: umím, Odvážlivec',
    );
    expect(cells[1].querySelector('[aria-label]')!.getAttribute('aria-label')).toBe(
      'bag: umím, zopakovat',
    );
    expect(cells[0].textContent).toContain('🦁');
    expect(cells[1].textContent).toContain('🔁');
    expect(cells[2].textContent).not.toMatch(/🔁|🦁/);
    // Never a word of failure.
    expect(body.textContent).not.toMatch(/neumíš|chyb|prohrál/i);
  });

  it('a sticker with its word is a button; without one it is a picture', () => {
    const body = render([sticker('pen'), sticker('bag')], new Map([['pen', word('pen')]]));
    expect(body.querySelectorAll('button')).toHaveLength(1);
    expect(body.querySelector('button')!.getAttribute('aria-label')).toBe('pen: čeká na tebe');
    expect(body.querySelectorAll('[role="img"]')).toHaveLength(1);
  });

  it("a calm legend of the states, with the page's own kind of face", () => {
    const body = render([sticker('pen', { word: undefined, face: '4 + 3', id: 'math:4+3' })]);
    const legend = body.querySelector('[data-testid="album-legend"]')!;
    expect(legend.textContent).toMatch(/Čeká na tebe.*Učím se.*Umím.*Zopakovat.*Odvážlivec/s);
    expect(legend.textContent).toContain('4 + 3');
  });

  it('the nest pages: reached or not yet, never a learning state or its legend', () => {
    const feeder = { ...emptyFeeder(), visited: ['hare' as const] };
    const wishes = { ...emptyWishes(), fulfilled: ['snail-lettuce'] };
    for (const page of nestAlbumPages(feeder, wishes, ['ladybird'])) {
      expect(page.kind, page.id).not.toBe('learning');
      const legend = albumLegend(page);
      expect(legend.map((l) => l.state)).toEqual(['new', 'known']);
      expect(new Set(page.stickers.map((s) => s.state))).toEqual(new Set(['new', 'known']));
      const body = render(page.stickers, undefined, legend);
      const text = body.querySelector('[data-testid="album-legend"]')!.textContent!;
      for (const learning of ALBUM_LEGENDS.learning) expect(text).not.toContain(learning.text);
      expect(body.textContent).not.toMatch(/🔁|🦁|Učím se|Umím|Zopakovat|Odvážlivec/);
      const labels = [...body.querySelectorAll('[role="img"]')].map((e) =>
        e.getAttribute('aria-label'),
      );
      expect(labels.some((l) => /: (už tu byl|máš)$/.test(l!))).toBe(true);
      expect(labels.every((l) => !/umím|učím|čeká/.test(l!))).toBe(true);
      unmount(mounted.pop()!);
      document.body.innerHTML = '';
    }
  });
});
