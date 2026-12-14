/**
 * The owl's thought bubble (`OwlThought.svelte`) on "Můj pokrok" and in the
 * nest: the one thought `chooseThought` picks from the wallet as shown (no
 * request), where tapping it goes, and the ✕ that hides it for the rest of
 * the child's local day on this device (`hrave-uceni:thought-hidden`, with
 * the login). Logged in, with the wallet from the API, only. "Můj pokrok"
 * says the same news in the owl's speech bubble (`worldNews`: a wish, a weed,
 * fruit, honey in the hive; never hunger, the nest is reached through the world) with a badge on
 * the world's tile.
 */
import { deviceOffset, localDayAt } from '#lib/economy/days.js';
import { fullness } from '#lib/nest/food.js';
import { ANIMALS } from '#lib/nest/animals.js';
import { chooseThought, type Thought, type ThoughtTarget } from '#lib/nest/thoughts.js';
import { getWish } from '#lib/nest/wishes.js';
import { routes, type Grade } from '#lib/routes.js';
import { account } from './account.svelte.js';
import { gardenShown, thingsShown, wishesShown } from './garden.js';
import { persisted } from './persisted.svelte.js';

export const THOUGHT_HIDDEN_KEY = 'hrave-uceni:thought-hidden';

interface Hidden {
  login: string;
  day: string;
}

const hidden = persisted<Hidden | null>(THOUGHT_HIDDEN_KEY, {
  parse: (raw) => {
    try {
      const v = JSON.parse(raw) as unknown;
      if (typeof v !== 'object' || v === null) return undefined;
      const { login, day } = v as Record<string, unknown>;
      return typeof login === 'string' && typeof day === 'string' ? { login, day } : undefined;
    } catch {
      return undefined;
    }
  },
  serialize: (value) => JSON.stringify(value),
  default: null,
});

const localToday = (now: number) => localDayAt(now, deviceOffset(new Date(now)));

/** The owl's thought now, or null (none, logged out, or hidden today). */
export function owlThought(now = Date.now()): Thought | null {
  const login = account.profile?.login;
  const wallet = account.wallet;
  if (!login || !wallet || !account.walletLoaded) return null;
  const h = hidden.value;
  if (h && h.login === login && h.day === localToday(now)) return null;
  return chooseThought({
    wishes: wishesShown(),
    garden: gardenShown(),
    fullness: fullness(wallet.nest, now),
    honey: thingsShown().honey,
  });
}

/** The ✕: no thought for the rest of the local day on this device. */
export function hideThought(now = Date.now()): void {
  const login = account.profile?.login;
  if (login) hidden.value = { login, day: localToday(now) };
}

export function thoughtHref(grade: Grade, target: ThoughtTarget): string {
  return routes.garden(grade, { place: target.place });
}

/** News from the owl's world for "Můj pokrok": the thought, and the tile's badge ("🐞 přání"). */
export interface WorldNews {
  thought: Thought;
  badge: string;
}

/** What waits in the world now (a wish, weeds, ripe fruit, honey), or null; never hidden by the ✕. */
export function worldNews(): WorldNews | null {
  const wallet = account.wallet;
  if (!account.profile || !wallet || !account.walletLoaded) return null;
  const wishes = wishesShown();
  const thought = chooseThought({
    wishes,
    garden: gardenShown(),
    fullness: 'full',
    honey: thingsShown().honey,
  });
  if (!thought) return null;
  switch (thought.kind) {
    case 'wish': {
      const wish = wishes.open ? getWish(wishes.open.id) : undefined;
      return { thought, badge: `${wish ? ANIMALS[wish.friend].emoji : '💭'} přání` };
    }
    case 'weed':
      return { thought, badge: '🌿 plevel' };
    case 'fruit':
      return { thought, badge: '🧺 úroda' };
    case 'honey':
      return { thought, badge: '🍯 med' };
    default:
      return null;
  }
}
