/**
 * Friends' wishes (accounts plan, F6 decisions, "Spending"): now and then a
 * friend the child owns (the shop's Kamarádi, never a forest guest of the
 * feeder) wishes for something small. A new wish comes with a
 * game finished when at least 5 games were finished and at least 2 local
 * days passed since the last wish came; at most one is open; it never
 * expires; ignoring it costs nothing. Fulfilling it (a gift bought for
 * acorns, `kinds/gift.ts`) gives joy and an album sticker. One per child,
 * kept in the wallet (`src/lib/economy/yard.ts`). Pure; relative imports
 * only.
 */
import { daysFrom } from '../economy/days.js';
import { GIFT_PRICES, WISH_AFTER } from '../economy/numbers.js';
import type { ProduceId } from '../garden/seeds.js';

export interface Wish {
  id: string;
  /** The friend who wishes: a catalogue friend (`friends`), only ever one the child owns. */
  friend: string;
  /** Who wishes ("Beruška"). */
  who: string;
  whoEmoji: string;
  /** The wish in the friend's words, never pressing. */
  text: string;
  /**
   * Its price is in `GIFT_PRICES`. `produce`: a wish for produce also takes
   * one of these from the garden's basket, free (`kinds/basket-gift.ts`);
   * buying it always works too.
   */
  gift: { name: string; accusative: string; emoji: string; price: number; produce?: ProduceId[] };
  /** After the gift: "Beruška má radost!" */
  joy: string;
}

type RawWish = Pick<Wish, 'id' | 'text'> & { gift: Omit<Wish['gift'], 'price'> };

/**
 * Every friend of the shop (catalogue category Kamarádi, by item id) with
 * its 1 to 3 wishes: what it wants, produce from the garden or a gift.
 * Only friends the child owns wish (owner); the forest's guests at the
 * feeder are another thing (feeder.ts). `wishes.test.ts` keeps this equal
 * to the catalogue's friends.
 */
export const FRIEND_WISHES: Readonly<
  Record<string, { who: string; whoEmoji: string; wishes: readonly RawWish[] }>
> = {
  ladybird: {
    who: 'Beruška',
    whoEmoji: '🐞',
    wishes: [
      {
        id: 'ladybird-flower',
        text: 'Beruška by si moc přála kytičku.',
        gift: { name: 'Kytička', accusative: 'kytičku', emoji: '🌼' },
      },
    ],
  },
  snail: {
    who: 'Šnek',
    whoEmoji: '🐌',
    wishes: [
      {
        id: 'snail-lettuce',
        text: 'Šnek by si dal lísteček salátu.',
        gift: { name: 'Salát', accusative: 'salát', emoji: '🥬' },
      },
      {
        id: 'snail-carrot',
        text: 'Šnek by si rád pochutnal na mrkvi.',
        gift: { name: 'Mrkev', accusative: 'mrkev', emoji: '🥕', produce: ['carrot'] },
      },
    ],
  },
  mouse: {
    who: 'Myška',
    whoEmoji: '🐭',
    wishes: [
      {
        id: 'mouse-cheese',
        text: 'Myška by si moc přála kousek sýra.',
        gift: { name: 'Sýr', accusative: 'sýr', emoji: '🧀' },
      },
      {
        id: 'mouse-seeds',
        text: 'Myška by si zobla slunečnicová semínka.',
        gift: {
          name: 'Semínka',
          accusative: 'semínka',
          emoji: '🌻',
          produce: ['sunflower-seeds'],
        },
      },
      {
        id: 'mouse-nut',
        text: 'Myška by si moc přála oříšek.',
        gift: { name: 'Oříšek', accusative: 'oříšek', emoji: '🥜', produce: ['hazelnut'] },
      },
    ],
  },
  butterfly: {
    who: 'Motýl',
    whoEmoji: '🦋',
    wishes: [
      {
        id: 'butterfly-honey',
        text: 'Motýl by si dal kapičku medu.',
        gift: { name: 'Med', accusative: 'med', emoji: '🍯' },
      },
      {
        id: 'butterfly-berries',
        text: 'Motýl by si dal sladkou bobulku.',
        gift: {
          name: 'Bobule',
          accusative: 'bobule',
          emoji: '🫐',
          produce: ['cherry', 'blueberry', 'currant', 'rosehip', 'strawberry', 'raspberry'],
        },
      },
    ],
  },
  hedgehog: {
    who: 'Ježek',
    whoEmoji: '🦔',
    wishes: [
      {
        id: 'hedgehog-apple',
        text: 'Ježek by si moc přál jablíčko.',
        gift: { name: 'Jablíčko', accusative: 'jablíčko', emoji: '🍎', produce: ['apple', 'pear'] },
      },
      {
        id: 'hedgehog-leaves',
        text: 'Ježek by si přál hromádku listí na spaní.',
        gift: { name: 'Listí', accusative: 'listí', emoji: '🍂' },
      },
    ],
  },
  owlet: {
    who: 'Sovička',
    whoEmoji: '🦉',
    wishes: [
      {
        id: 'owlet-book',
        text: 'Sovička by si ráda četla. Přála by si knížku.',
        gift: { name: 'Knížka', accusative: 'knížku', emoji: '📖' },
      },
      {
        id: 'owlet-house',
        text: 'Sovička by si přála malou budku.',
        gift: { name: 'Budka', accusative: 'budku', emoji: '🏠' },
      },
    ],
  },
};

/**
 * Every wish, each friend's first one first (round robin over the friends
 * in the catalogue's order), so a child with several friends hears from
 * each in turn; a sticker is earned once per wish.
 */
export const WISHES: readonly Wish[] = (() => {
  const friends = Object.entries(FRIEND_WISHES);
  const most = Math.max(...friends.map(([, f]) => f.wishes.length));
  const list: Wish[] = [];
  for (let i = 0; i < most; i++)
    for (const [friend, { who, whoEmoji, wishes }] of friends) {
      const raw = wishes[i];
      if (raw)
        list.push({
          ...raw,
          friend,
          who,
          whoEmoji,
          joy: `${who} má radost!`,
          gift: { ...raw.gift, price: GIFT_PRICES[raw.id] },
        });
    }
  return list;
})();

const BY_ID = new Map(WISHES.map((w) => [w.id, w]));
export const getWish = (id: string): Wish | undefined => BY_ID.get(id);

/** The wishes of the friends the child owns, in `WISHES` order. */
export const ownedWishes = (owned: readonly string[]): Wish[] =>
  WISHES.filter((w) => owned.includes(w.friend));

/** The child owns a friend who can wish. */
export const hasFriend = (owned: readonly string[]): boolean => ownedWishes(owned).length > 0;

export interface WishState {
  version: 1;
  /** The open wish and the local day it came. */
  open: { id: string; day: string } | null;
  /** Wishes made so far (the next is the owned friends' wishes' `[made % length]`). */
  made: number;
  /** The local day the last wish came (also after it was fulfilled). */
  lastDay: string | null;
  /** Games finished since the last wish came. */
  games: number;
  /** Wishes fulfilled (each once: the album's stickers). */
  fulfilled: string[];
  /** The last gift given and its local day (the joy shows that day). */
  joy: { id: string; day: string } | null;
}

export function emptyWishes(): WishState {
  return { version: 1, open: null, made: 0, lastDay: null, games: 0, fulfilled: [], joy: null };
}

/**
 * A game finished on the local day `day`: counted, and a wish comes when it
 * is due (none open, at least 5 games since the last wish, at least 2 local
 * days since its day; none before the first wish) from a friend in `owned`
 * (none owned: no wish; the games still count, so one comes soon after the
 * first friend). A device clock that went back before the last wish's day
 * starts the 2 days again from `day`.
 */
export function countGame(state: WishState, day: string, owned: readonly string[]): WishState {
  const next: WishState = { ...state, fulfilled: [...state.fulfilled], games: state.games + 1 };
  if (next.lastDay && daysFrom(next.lastDay, day) < 0) next.lastDay = day;
  const daysOk = !next.lastDay || daysFrom(next.lastDay, day) >= WISH_AFTER.days;
  const choices = ownedWishes(owned);
  if (next.open || next.games < WISH_AFTER.games || !daysOk || !choices.length) return next;
  const wish = choices[next.made % choices.length];
  return { ...next, open: { id: wish.id, day }, made: next.made + 1, lastDay: day, games: 0 };
}

/** The open wish fulfilled on the local day `day` (paying is the purchase's): joy and a sticker. */
export function fulfil(state: WishState, day: string): WishState {
  if (!state.open) return state;
  const id = state.open.id;
  return {
    ...state,
    open: null,
    fulfilled: state.fulfilled.includes(id) ? [...state.fulfilled] : [...state.fulfilled, id],
    joy: { id, day },
  };
}

/** The friend glad on the local day `today`, or null. */
export const joyToday = (state: WishState, today: string): Wish | null =>
  (state.joy && state.joy.day === today && getWish(state.joy.id)) || null;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The open wish dropped when its friend is not in `owned` (only owned friends wish). */
export const forOwned = (state: WishState, owned: readonly string[]): WishState =>
  state.open && !owned.includes(getWish(state.open.id)?.friend ?? '')
    ? { ...state, open: null }
    : state;

/**
 * A stored wish state made valid (unknown wishes dropped; with `owned`, an
 * open wish of a friend not owned too); never throws.
 */
export function normalizeWishes(raw: unknown, owned?: readonly string[]): WishState {
  const state = emptyWishes();
  if (!isRecord(raw) || raw.version !== 1) return state;
  const dayed = (v: unknown): { id: string; day: string } | null =>
    isRecord(v) &&
    typeof v.id === 'string' &&
    getWish(v.id) &&
    typeof v.day === 'string' &&
    DAY.test(v.day)
      ? { id: v.id, day: v.day }
      : null;
  state.open = dayed(raw.open);
  state.joy = dayed(raw.joy);
  if (isCount(raw.made)) state.made = raw.made;
  if (typeof raw.lastDay === 'string' && DAY.test(raw.lastDay)) state.lastDay = raw.lastDay;
  if (isCount(raw.games)) state.games = raw.games;
  if (Array.isArray(raw.fulfilled))
    for (const id of raw.fulfilled)
      if (typeof id === 'string' && getWish(id) && !state.fulfilled.includes(id))
        state.fulfilled.push(id);
  return owned ? forOwned(state, owned) : state;
}
