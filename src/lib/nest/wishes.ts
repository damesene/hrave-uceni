/**
 * Friends' wishes (accounts plan, F6 decisions, "Spending"): now and then a
 * friend of the nest wishes for something small. A new wish comes with a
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

/**
 * In this order, then from the start again (a sticker is earned once per
 * wish). Every other wish asks for produce the garden can grow ("Garden v2").
 */
const RAW: readonly (Omit<Wish, 'gift'> & { gift: Omit<Wish['gift'], 'price'> })[] = [
  {
    id: 'ladybird-flower',
    who: 'Beruška',
    whoEmoji: '🐞',
    text: 'Beruška by si moc přála kytičku.',
    gift: { name: 'Kytička', accusative: 'kytičku', emoji: '🌼' },
    joy: 'Beruška má radost!',
  },
  {
    id: 'hare-carrot',
    who: 'Zajíc',
    whoEmoji: '🐇',
    text: 'Zajíc by si moc rád pochutnal na mrkvi.',
    gift: { name: 'Mrkev', accusative: 'mrkev', emoji: '🥕', produce: ['carrot'] },
    joy: 'Zajíc má radost!',
  },
  {
    id: 'snail-lettuce',
    who: 'Šnek',
    whoEmoji: '🐌',
    text: 'Šnek by si dal lísteček salátu.',
    gift: { name: 'Salát', accusative: 'salát', emoji: '🥬' },
    joy: 'Šnek má radost!',
  },
  {
    id: 'jay-berries',
    who: 'Sojka',
    whoEmoji: '🪶',
    text: 'Sojka by si dala hrstičku bobulí.',
    gift: {
      name: 'Bobule',
      accusative: 'bobule',
      emoji: '🫐',
      produce: ['cherry', 'blueberry', 'currant', 'rosehip', 'strawberry', 'raspberry'],
    },
    joy: 'Sojka má radost!',
  },
  {
    id: 'mouse-cheese',
    who: 'Myška',
    whoEmoji: '🐭',
    text: 'Myška by si moc přála kousek sýra.',
    gift: { name: 'Sýr', accusative: 'sýr', emoji: '🧀' },
    joy: 'Myška má radost!',
  },
  {
    id: 'squirrel-nut',
    who: 'Veverka',
    whoEmoji: '🐿️',
    text: 'Veverka by si moc přála oříšek.',
    gift: { name: 'Oříšek', accusative: 'oříšek', emoji: '🥜', produce: ['hazelnut'] },
    joy: 'Veverka má radost!',
  },
  {
    id: 'squirrel-scarf',
    who: 'Veverka',
    whoEmoji: '🐿️',
    text: 'Veverce je zima na ouška. Přála by si čepičku.',
    gift: { name: 'Čepička', accusative: 'čepičku', emoji: '🧢' },
    joy: 'Veverka má radost!',
  },
  {
    id: 'hedgehog-leaves',
    who: 'Ježek',
    whoEmoji: '🦔',
    text: 'Ježek by si přál hromádku listí na spaní.',
    gift: { name: 'Listí', accusative: 'listí', emoji: '🍂' },
    joy: 'Ježek má radost!',
  },
  {
    id: 'sparrow-seeds',
    who: 'Vrabec',
    whoEmoji: '🐦',
    text: 'Vrabec by si zobl slunečnicová semínka.',
    gift: {
      name: 'Semínka',
      accusative: 'semínka',
      emoji: '🌻',
      produce: ['sunflower-seeds'],
    },
    joy: 'Vrabec má radost!',
  },
  {
    id: 'butterfly-honey',
    who: 'Motýl',
    whoEmoji: '🦋',
    text: 'Motýl by si dal kapičku medu.',
    gift: { name: 'Med', accusative: 'med', emoji: '🍯' },
    joy: 'Motýl má radost!',
  },
  {
    id: 'hedgehog-apple',
    who: 'Ježek',
    whoEmoji: '🦔',
    text: 'Ježek by si moc přál jablíčko.',
    gift: { name: 'Jablíčko', accusative: 'jablíčko', emoji: '🍎', produce: ['apple', 'pear'] },
    joy: 'Ježek má radost!',
  },
  {
    id: 'sparrow-house',
    who: 'Vrabec',
    whoEmoji: '🐦',
    text: 'Vrabec by si přál malou budku.',
    gift: { name: 'Budka', accusative: 'budku', emoji: '🏠' },
    joy: 'Vrabec má radost!',
  },
  {
    id: 'owlet-book',
    who: 'Sovička',
    whoEmoji: '🦉',
    text: 'Sovička by si ráda četla. Přála by si knížku.',
    gift: { name: 'Knížka', accusative: 'knížku', emoji: '📖' },
    joy: 'Sovička má radost!',
  },
];

export const WISHES: readonly Wish[] = RAW.map((wish) => ({
  ...wish,
  gift: { ...wish.gift, price: GIFT_PRICES[wish.id] },
}));

const BY_ID = new Map(WISHES.map((w) => [w.id, w]));
export const getWish = (id: string): Wish | undefined => BY_ID.get(id);

export interface WishState {
  version: 1;
  /** The open wish and the local day it came. */
  open: { id: string; day: string } | null;
  /** Wishes made so far (the next is `WISHES[made % length]`). */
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
 * days since its day; none before the first wish). A device clock that went
 * back before the last wish's day starts the 2 days again from `day`.
 */
export function countGame(state: WishState, day: string): WishState {
  const next: WishState = { ...state, fulfilled: [...state.fulfilled], games: state.games + 1 };
  if (next.lastDay && daysFrom(next.lastDay, day) < 0) next.lastDay = day;
  const daysOk = !next.lastDay || daysFrom(next.lastDay, day) >= WISH_AFTER.days;
  if (next.open || next.games < WISH_AFTER.games || !daysOk) return next;
  const wish = WISHES[next.made % WISHES.length];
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

/** A stored wish state made valid (unknown wishes dropped); never throws. */
export function normalizeWishes(raw: unknown): WishState {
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
  return state;
}
