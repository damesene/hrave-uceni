/**
 * Friends' wishes (accounts plan, F6 decisions, "Spending"): now and then a
 * friend (an animal tamed by its visits, `animals.ts`; never bought) wishes
 * for something small. A new wish comes with a game finished when at least
 * 5 games were finished and at least 2 local days passed since the last
 * wish came; at most one is open; it never expires; ignoring it costs
 * nothing. Fulfilling it (a gift for acorns, `kinds/gift.ts`, or produce
 * from the basket) gives joy and an album sticker. One per child, kept in
 * the wallet (`src/lib/economy/yard.ts`). Pure; relative imports only.
 */
import { daysFrom } from '../economy/days.js';
import { GIFT_PRICES, WISH_AFTER } from '../economy/numbers.js';
import type { ProduceId } from '../garden/seeds.js';
import { ANIMALS, type AnimalId } from './animals.js';

export interface Wish {
  id: string;
  /** The friend who wishes: an animal, only ever one that is the child's friend. */
  friend: AnimalId;
  /** Who wishes ("Beruška"). */
  who: string;
  /** The wish in the friend's words, never pressing. */
  text: string;
  /**
   * Its price is in `GIFT_PRICES`. `produce`: a wish for produce also takes
   * one of these from the garden's basket, free (`kinds/basket-gift.ts`), and
   * its picture is the first produce drawn; buying it always works too.
   */
  gift: { name: string; accusative: string; emoji: string; price: number; produce?: ProduceId[] };
  /** After the gift: "Beruška má radost!" */
  joy: string;
}

type RawWish = Pick<Wish, 'id' | 'text'> & { gift: Omit<Wish['gift'], 'price'> };

const BERRIES: ProduceId[] = ['cherry', 'blueberry', 'currant', 'rosehip', 'strawberry'];
const flower = { name: 'Kytička', accusative: 'kytičku', emoji: '🌼' };
const seeds = {
  name: 'Semínka',
  accusative: 'semínka',
  emoji: '🌻',
  produce: ['sunflower-seeds'] as ProduceId[],
};
const nut = {
  name: 'Oříšek',
  accusative: 'oříšek',
  emoji: '🥜',
  produce: ['hazelnut'] as ProduceId[],
};
const berries = { name: 'Bobule', accusative: 'bobule', emoji: '🫐', produce: BERRIES };
const apple = {
  name: 'Jablíčko',
  accusative: 'jablíčko',
  emoji: '🍎',
  produce: ['apple', 'pear'] as ProduceId[],
};
const carrot = {
  name: 'Mrkev',
  accusative: 'mrkev',
  emoji: '🥕',
  produce: ['carrot'] as ProduceId[],
};

/**
 * Every animal with its 1 to 3 wishes: produce from the garden first where
 * it eats it, else a small gift. Only friends wish (owner). `wishes.test.ts`
 * keeps it equal to the animals.
 */
export const FRIEND_WISHES: Readonly<Record<AnimalId, readonly RawWish[]>> = {
  sparrow: [{ id: 'sparrow-seeds', text: 'Vrabec by si zobl semínka.', gift: seeds }],
  tit: [
    { id: 'tit-seeds', text: 'Sýkorka by si dala slunečnicová semínka.', gift: seeds },
    {
      id: 'tit-house',
      text: 'Sýkorka by si přála budku.',
      gift: { name: 'Budka', accusative: 'budku', emoji: '🏠' },
    },
  ],
  jay: [{ id: 'jay-berries', text: 'Sojka by si dala sladké bobule.', gift: berries }],
  squirrel: [{ id: 'squirrel-nut', text: 'Veverka by si moc přála oříšek.', gift: nut }],
  deer: [{ id: 'deer-apple', text: 'Srnka by si dala jablíčko.', gift: apple }],
  hare: [{ id: 'hare-carrot', text: 'Zajíc by si rád pochutnal na mrkvi.', gift: carrot }],
  hedgehog: [
    { id: 'hedgehog-apple', text: 'Ježek by si moc přál jablíčko.', gift: apple },
    {
      id: 'hedgehog-leaves',
      text: 'Ježek by si přál hromádku listí na spaní.',
      gift: { name: 'Listí', accusative: 'listí', emoji: '🍂' },
    },
  ],
  badger: [
    {
      id: 'badger-honey',
      text: 'Jezevec by si dal kapičku medu.',
      gift: { name: 'Med', accusative: 'med', emoji: '🍯', produce: ['honey'] },
    },
  ],
  snail: [
    {
      id: 'snail-lettuce',
      text: 'Šnek by si dal lísteček salátu.',
      gift: { name: 'Salát', accusative: 'salát', emoji: '🥬' },
    },
    { id: 'snail-carrot', text: 'Šnek by si rád pochutnal na mrkvi.', gift: carrot },
  ],
  butterfly: [
    { id: 'butterfly-flower', text: 'Motýl by si moc přál kytičku.', gift: flower },
    { id: 'butterfly-berries', text: 'Motýl by si dal sladkou bobulku.', gift: berries },
  ],
  ladybird: [{ id: 'ladybird-flower', text: 'Beruška by si moc přála kytičku.', gift: flower }],
  mouse: [
    {
      id: 'mouse-cheese',
      text: 'Myška by si moc přála kousek sýra.',
      gift: { name: 'Sýr', accusative: 'sýr', emoji: '🧀' },
    },
    { id: 'mouse-seeds', text: 'Myška by si zobla slunečnicová semínka.', gift: seeds },
    { id: 'mouse-nut', text: 'Myška by si moc přála oříšek.', gift: nut },
  ],
  owlet: [
    {
      id: 'owlet-book',
      text: 'Sovička by si ráda četla. Přála by si knížku.',
      gift: { name: 'Knížka', accusative: 'knížku', emoji: '📖' },
    },
  ],
};

/**
 * Every wish, each friend's first one first (round robin over the animals
 * in their order), so a child with several friends hears from
 * each in turn; a sticker is earned once per wish.
 */
export const WISHES: readonly Wish[] = (() => {
  const friends = Object.entries(FRIEND_WISHES) as [AnimalId, readonly RawWish[]][];
  const most = Math.max(...friends.map(([, w]) => w.length));
  const list: Wish[] = [];
  for (let i = 0; i < most; i++)
    for (const [friend, wishes] of friends) {
      const raw = wishes[i];
      const who = ANIMALS[friend].name;
      if (raw)
        list.push({
          ...raw,
          friend,
          who,
          joy: `${who} má radost!`,
          gift: { ...raw.gift, price: GIFT_PRICES[raw.id] },
        });
    }
  return list;
})();

const BY_ID = new Map(WISHES.map((w) => [w.id, w]));
export const getWish = (id: string): Wish | undefined => BY_ID.get(id);

/** The wishes of the child's friends, in `WISHES` order. */
export const friendsWishes = (friends: readonly string[]): Wish[] =>
  WISHES.filter((w) => friends.includes(w.friend));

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
 * days since its day; none before the first wish) from one of `friends`
 * (no friend yet: no wish; the games still count, so one comes soon after
 * the first friend). A device clock that went back before the last wish's day
 * starts the 2 days again from `day`.
 */
export function countGame(state: WishState, day: string, friends: readonly string[]): WishState {
  const next: WishState = { ...state, fulfilled: [...state.fulfilled], games: state.games + 1 };
  if (next.lastDay && daysFrom(next.lastDay, day) < 0) next.lastDay = day;
  const daysOk = !next.lastDay || daysFrom(next.lastDay, day) >= WISH_AFTER.days;
  const choices = friendsWishes(friends);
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

/** A stored wish state parsed strictly (unknown wishes dropped); never throws. */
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
