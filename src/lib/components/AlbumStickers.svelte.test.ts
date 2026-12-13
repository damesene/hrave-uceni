// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { Word } from '#lib/content/types.js';
import type { Sticker } from '#lib/progress/album.js';
import AlbumStickers from './AlbumStickers.svelte';

const mounted: ReturnType<typeof mount>[] = [];
afterEach(() => {
  while (mounted.length) unmount(mounted.pop()!);
  document.body.innerHTML = '';
});

function render(stickers: Sticker[], words?: Map<string, Word>) {
  mounted.push(mount(AlbumStickers, { target: document.body, props: { stickers, words } }));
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
});
