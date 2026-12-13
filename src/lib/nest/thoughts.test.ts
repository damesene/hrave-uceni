import { describe, expect, it } from 'vitest';
import { emptyGarden, type GardenState } from '../garden/garden.js';
import { getItem, ITEMS } from './catalogue.js';
import { emptyNest } from './state.js';
import { chooseThought, GOAL_SHARE, savingGoal, type ThoughtInput } from './thoughts.js';
import { emptyWishes, WISHES } from './wishes.js';

const STATS = { knownWords: 0, knownFacts: 0, games: 0, stickers: 0 };
const base = (over: Partial<ThoughtInput> = {}): ThoughtInput => ({
  wishes: emptyWishes(),
  garden: emptyGarden(),
  fullness: 'content',
  nest: emptyNest(),
  balance: 0,
  stats: STATS,
  ...over,
});
const wishing = () => ({ ...emptyWishes(), open: { id: WISHES[0].id, day: '2026-12-13' } });
const withWeed = (): GardenState => ({ ...emptyGarden(), weeds: 1 });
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

  it("a friend's wish first, in the friend's words with the gift, to the feeder", () => {
    const t = chooseThought(
      base({ wishes: wishing(), garden: withWeed(), fullness: 'peckish', balance: 4 }),
    );
    expect(t).toEqual({
      kind: 'wish',
      text: 'Beruška by si moc přála kytičku 🌼',
      target: { to: 'feeder' },
    });
  });

  it('then the garden: a weed before ripe fruit', () => {
    expect(chooseThought(base({ garden: withWeed(), fullness: 'peckish' }))).toMatchObject({
      kind: 'weed',
      target: { to: 'garden' },
    });
    expect(chooseThought(base({ garden: withFruit(), fullness: 'peckish' }))).toMatchObject({
      kind: 'fruit',
      text: 'Na zahrádce dozrálo ovoce 🧺',
    });
  });

  it('then gentle hunger, only when the owl is peckish', () => {
    expect(chooseThought(base({ fullness: 'peckish', balance: 4 }))).toEqual({
      kind: 'hunger',
      text: 'Trochu mi kručí v bříšku 🍓',
      target: { to: 'food' },
    });
    expect(chooseThought(base({ fullness: 'full' }))?.kind).not.toBe('hunger');
  });

  it('then a saving goal: the cheapest thing still short, from 80% of its price', () => {
    // The cheapest things (5 🌰) unlocked at the start: the bow first by id order.
    const cheapest = ITEMS.filter((i) => i.category !== 'food' && !i.starter && i.price > 0).sort(
      (a, b) => a.price - b.price || a.id.localeCompare(b.id),
    )[0];
    const at = Math.ceil(cheapest.price * GOAL_SHARE);
    expect(chooseThought(base({ balance: at - 1 }))).toBeNull();
    const t = chooseThought(base({ balance: at }));
    expect(t).toEqual({
      kind: 'goal',
      text: `Chtěla bych ${cheapest.accusative}, ještě ${cheapest.price - at}\u00a0🌰`,
      target: { to: 'item', item: cheapest.id },
      item: cheapest.id,
    });
  });

  it('a goal skips what is owned, locked or already affordable', () => {
    // With 9 acorns everything at 5 and 8 is affordable: the next short one is the goal.
    const goal = savingGoal(emptyNest(), 9, STATS);
    expect(goal?.item.price).toBeGreaterThan(9);
    expect(goal!.item.price * GOAL_SHARE).toBeLessThanOrEqual(9);
    expect(goal?.missing).toBe(goal!.item.price - 9);
    // Locked things are never a goal (headphones need 10 known words).
    const headphones = getItem('headphones')!;
    const near = Math.ceil(headphones.price * GOAL_SHARE);
    const nest = {
      ...emptyNest(),
      owned: ITEMS.filter(
        (i) =>
          i.price < headphones.price || (i.price === headphones.price && i.id !== 'headphones'),
      ).map((i) => i.id),
    };
    expect(savingGoal(nest, near, STATS)?.item.id).not.toBe('headphones');
    expect(savingGoal(nest, near, { ...STATS, knownWords: 10 })?.item.id).toBe('headphones');
  });
});
