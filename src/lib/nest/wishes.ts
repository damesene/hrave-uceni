/**
 * Friends' wishes (accounts plan, F6 decisions, "Spending"): now and then a
 * friend (an animal tamed by its visits, `animals.ts`; never bought) wishes
 * for something small. A new wish comes with a game finished when at least
 * 5 games were finished and at least 2 local days passed since the last
 * wish came; at most one is open; it never expires; ignoring it costs
 * nothing. A wish is always food from the garden (owner, 2026-12-14: food
 * is only grown, never bought; the hedgehog's leaves are the oak's), given
 * from the basket (`kinds/basket-gift.ts`): joy and an album sticker. One per child, kept in
 * the wallet (`src/lib/economy/yard.ts`). Pure; relative imports only.
 */
import { daysFrom } from '../economy/days.js';
import { WISH_AFTER } from '../economy/numbers.js';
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
   * What it asks for: one of `produce` from the basket (the picture is the
   * first one drawn).
   */
  gift: { name: string; accusative: string; emoji: string; produce: readonly ProduceId[] };
  /** After the gift: "Beruška má radost!" */
  joy: string;
}

type RawWish = Pick<Wish, 'id' | 'text' | 'gift'>;

const gift = (name: string, accusative: string, emoji: string, ...produce: ProduceId[]) => ({
  name,
  accusative,
  emoji,
  produce,
});
const grain = gift('Zrní', 'zrní', '🌾', 'grain');
const seeds = gift('Semínka', 'semínka', '🌻', 'sunflower-seeds');
const nut = gift('Oříšek', 'oříšek', '🥜', 'hazelnut');
const berries = gift('Bobule', 'bobule', '🍓', 'currant', 'strawberry');
const strawberry = gift('Jahůdka', 'jahůdku', '🍓', 'strawberry');
const apple = gift('Jablíčko', 'jablíčko', '🍎', 'apple');
const carrot = gift('Mrkev', 'mrkev', '🥕', 'carrot');
const lettuce = gift('Salát', 'salát', '🥬', 'lettuce');
const hay = gift('Seno', 'seno', '🌿', 'hay');
const leaves = gift('Listí', 'listí', '🍂', 'leaves');
const honey = gift('Med', 'med', '🍯', 'honey');

/**
 * Every animal with its 1 to 3 wishes, each for something it eats from the
 * garden (the hedgehog's leaves to sleep in). Only friends wish (owner).
 * `wishes.test.ts` keeps it equal to the animals.
 */
export const FRIEND_WISHES: Readonly<Record<AnimalId, readonly RawWish[]>> = {
  sparrow: [{ id: 'sparrow-grain', text: 'Vrabec by si zobl zrní.', gift: grain }],
  tit: [{ id: 'tit-seeds', text: 'Sýkorka by si dala slunečnicová semínka.', gift: seeds }],
  jay: [{ id: 'jay-berries', text: 'Sojka by si dala sladké bobule.', gift: berries }],
  squirrel: [{ id: 'squirrel-nut', text: 'Veverka by si moc přála oříšek.', gift: nut }],
  deer: [
    { id: 'deer-apple', text: 'Srnka by si dala jablíčko.', gift: apple },
    { id: 'deer-hay', text: 'Srnka by si dala voňavé seno.', gift: hay },
  ],
  hare: [
    { id: 'hare-carrot', text: 'Zajíc by si rád pochutnal na mrkvi.', gift: carrot },
    { id: 'hare-lettuce', text: 'Zajíc by si dal lísteček salátu.', gift: lettuce },
  ],
  hedgehog: [
    { id: 'hedgehog-apple', text: 'Ježek by si moc přál jablíčko.', gift: apple },
    { id: 'hedgehog-leaves', text: 'Ježek by si přál hromádku listí na spaní.', gift: leaves },
  ],
  badger: [{ id: 'badger-honey', text: 'Jezevec by si dal kapičku medu.', gift: honey }],
  snail: [
    { id: 'snail-lettuce', text: 'Šnek by si dal lísteček salátu.', gift: lettuce },
    { id: 'snail-carrot', text: 'Šnek by si rád pochutnal na mrkvi.', gift: carrot },
  ],
  butterfly: [
    { id: 'butterfly-strawberry', text: 'Motýl by si dal sladkou jahůdku.', gift: strawberry },
    { id: 'butterfly-berries', text: 'Motýl by si dal sladkou bobulku.', gift: berries },
  ],
  ladybird: [
    { id: 'ladybird-strawberry', text: 'Beruška by si moc přála jahůdku.', gift: strawberry },
  ],
  mouse: [
    { id: 'mouse-grain', text: 'Myška by si moc přála trochu zrní.', gift: grain },
    { id: 'mouse-seeds', text: 'Myška by si zobla slunečnicová semínka.', gift: seeds },
    { id: 'mouse-nut', text: 'Myška by si moc přála oříšek.', gift: nut },
  ],
  owlet: [{ id: 'owlet-strawberry', text: 'Sovička by si dala jahůdku.', gift: strawberry }],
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
      if (raw) list.push({ ...raw, friend, who, joy: `${who} má radost!` });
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

/** The open wish fulfilled on the local day `day` (the gift from the basket is the change's): joy and a sticker. */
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
