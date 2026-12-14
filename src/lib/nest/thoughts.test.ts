import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { emptyGarden, type GardenState } from '../garden/garden.js';
import { chooseThought, type Thought, type ThoughtInput } from './thoughts.js';
import { emptyWishes, WISHES } from './wishes.js';

const base = (over: Partial<ThoughtInput> = {}): ThoughtInput => ({
  wishes: emptyWishes(),
  garden: emptyGarden(),
  fullness: 'content',
  ...over,
});
const wishing = () => ({ ...emptyWishes(), open: { id: WISHES[0].id, day: '2026-12-13' } });
const withWeed = (): GardenState => ({
  ...emptyGarden(),
  areas: { flowerbed: { columns: 1, plants: [] } },
  weeds: [{ area: 'flowerbed', col: 0, row: 0, at: 4 }],
});
const withFruit = (): GardenState => ({
  ...emptyGarden(),
  areas: {
    flowerbed: {
      columns: 1,
      plants: [{ seed: 'carrot', col: 0, row: 0, growth: 2, produce: 1, cared: false }],
    },
  },
});

describe("the owl's thought (one at a time, by priority)", () => {
  it('thinks nothing when nothing waits', () => {
    expect(chooseThought(base())).toBeNull();
    expect(chooseThought(base({ wishes: null, garden: null }))).toBeNull();
  });

  it("a friend's wish first, in the friend's words with the gift, to the friend's place", () => {
    const t = chooseThought(base({ wishes: wishing(), garden: withWeed(), fullness: 'peckish' }));
    expect(t).toEqual({
      kind: 'wish',
      text: 'Vrabec by si zobl zrní 🌾',
      target: { to: 'world', place: 'nest' },
    });
  });

  it('then the garden: a weed before ripe fruit', () => {
    expect(chooseThought(base({ garden: withWeed(), fullness: 'peckish' }))).toMatchObject({
      kind: 'weed',
      target: { to: 'world', place: 'flowerbed' },
    });
    expect(chooseThought(base({ garden: withFruit(), fullness: 'peckish' }))).toMatchObject({
      kind: 'fruit',
      text: 'Na zahrádce dozrála úroda 🧺',
    });
  });

  it('then honey waiting in the hive, before hunger and after fruit', () => {
    expect(chooseThought(base({ honey: 2, fullness: 'peckish' }))).toEqual({
      kind: 'honey',
      text: 'Včelky nanosily med 🍯',
      target: { to: 'world', place: 'meadow' },
    });
    expect(chooseThought(base({ garden: withFruit(), honey: 2 }))?.kind).toBe('fruit');
    expect(chooseThought(base({ honey: 0 }))).toBeNull();
  });

  it('then gentle hunger, only when the owl is peckish', () => {
    expect(chooseThought(base({ fullness: 'peckish' }))).toEqual({
      kind: 'hunger',
      text: 'Trochu mi kručí v bříšku 🍓',
      target: { to: 'world', place: 'flowerbed' },
    });
    expect(chooseThought(base({ fullness: 'full' }))?.kind).not.toBe('hunger');
  });

  it('never names a shop item or a price (owner: no push toward a purchase)', () => {
    // Every thought the inputs can give: each wish, the garden, hunger.
    const thoughts: Thought[] = [
      ...WISHES.map((w) =>
        chooseThought(
          base({ wishes: { ...emptyWishes(), open: { id: w.id, day: '2026-12-13' } } }),
        ),
      ),
      chooseThought(base({ garden: withWeed() })),
      chooseThought(base({ garden: withFruit() })),
      chooseThought(base({ fullness: 'peckish' })),
    ].filter((t): t is Thought => t !== null);
    expect(thoughts.length).toBe(WISHES.length + 3);
    // The rules read nothing of the shop: no item, price or balance to point at.
    const code = readFileSync(new URL('./thoughts.ts', import.meta.url), 'utf8').replace(
      /\/\*[\s\S]*?\*\/|\/\/.*$/gm,
      '',
    );
    expect(code).not.toMatch(/catalogue|price|balance|acorn|canBuy/);
    for (const t of thoughts) {
      expect(t.text, t.text).not.toMatch(/\u{1F330}|žalud|\d/u);
      expect(t.target.to).toBe('world');
      expect(Object.keys(t).sort()).toEqual(['kind', 'target', 'text']);
    }
  });
});
