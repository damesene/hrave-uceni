/**
 * Friends' wishes (accounts plan, F6 decisions, "Spending"): now and then a
 * friend of the nest wishes for something small. A new wish appears only
 * when at least 5 games were played and at least 2 days passed since the
 * last wish appeared; at most one is open; it never expires; ignoring it
 * costs nothing. Fulfilling it (a gift bought for acorns) gives joy and an
 * album sticker. User level (not per grade). Pure; relative imports only.
 */
import {
  dayOf,
  daysBetween,
  DAY_PATTERN,
  freshGames,
  isCount,
  isRecord,
  parseSeen,
  type GameTick,
} from '../garden/games.js';

export const WISH_AFTER_GAMES = 5;
export const WISH_AFTER_DAYS = 2;

export interface Wish {
  id: string;
  /** Who wishes ("Beruška"). */
  who: string;
  whoEmoji: string;
  /** The wish in the friend's words, never pressing. */
  text: string;
  gift: { name: string; accusative: string; emoji: string; price: number };
  /** After the gift: "Beruška má radost!" */
  joy: string;
}

/** In this order, then from the start again (a sticker is earned once per wish). */
export const WISHES: readonly Wish[] = [
  {
    id: 'ladybird-flower',
    who: 'Beruška',
    whoEmoji: '🐞',
    text: 'Beruška by si moc přála kytičku.',
    gift: { name: 'Kytička', accusative: 'kytičku', emoji: '🌼', price: 2 },
    joy: 'Beruška má radost!',
  },
  {
    id: 'snail-lettuce',
    who: 'Šnek',
    whoEmoji: '🐌',
    text: 'Šnek by si dal lísteček salátu.',
    gift: { name: 'Salát', accusative: 'salát', emoji: '🥬', price: 2 },
    joy: 'Šnek má radost!',
  },
  {
    id: 'mouse-cheese',
    who: 'Myška',
    whoEmoji: '🐭',
    text: 'Myška by si moc přála kousek sýra.',
    gift: { name: 'Sýr', accusative: 'sýr', emoji: '🧀', price: 2 },
    joy: 'Myška má radost!',
  },
  {
    id: 'squirrel-scarf',
    who: 'Veverka',
    whoEmoji: '🐿️',
    text: 'Veverce je zima na ouška. Přála by si čepičku.',
    gift: { name: 'Čepička', accusative: 'čepičku', emoji: '🧢', price: 3 },
    joy: 'Veverka má radost!',
  },
  {
    id: 'hedgehog-leaves',
    who: 'Ježek',
    whoEmoji: '🦔',
    text: 'Ježek by si přál hromádku listí na spaní.',
    gift: { name: 'Listí', accusative: 'listí', emoji: '🍂', price: 2 },
    joy: 'Ježek má radost!',
  },
  {
    id: 'butterfly-honey',
    who: 'Motýl',
    whoEmoji: '🦋',
    text: 'Motýl by si dal kapičku medu.',
    gift: { name: 'Med', accusative: 'med', emoji: '🍯', price: 2 },
    joy: 'Motýl má radost!',
  },
  {
    id: 'sparrow-house',
    who: 'Vrabec',
    whoEmoji: '🐦',
    text: 'Vrabec by si přál malou budku.',
    gift: { name: 'Budka', accusative: 'budku', emoji: '🏠', price: 3 },
    joy: 'Vrabec má radost!',
  },
  {
    id: 'owlet-book',
    who: 'Sovička',
    whoEmoji: '🦉',
    text: 'Sovička by si ráda četla. Přála by si knížku.',
    gift: { name: 'Knížka', accusative: 'knížku', emoji: '📖', price: 3 },
    joy: 'Sovička má radost!',
  },
];

const BY_ID = new Map(WISHES.map((w) => [w.id, w]));
export const getWish = (id: string): Wish | undefined => BY_ID.get(id);

export interface WishState {
  version: 1;
  /** The open wish and the local day it appeared. */
  open: { id: string; day: string } | null;
  /** Wishes made so far (the next is `WISHES[made % length]`). */
  made: number;
  /** The local day the last wish appeared (also after it was fulfilled). */
  lastDay: string | null;
  /** Games counted since the last wish appeared. */
  games: number;
  /** Wishes fulfilled (each once: the album's stickers). */
  fulfilled: string[];
  /** The last gift given and its local day (the joy shows that day). */
  joy: { id: string; day: string } | null;
  seen: string[] | null;
}

export function emptyWishes(): WishState {
  return {
    version: 1,
    open: null,
    made: 0,
    lastDay: null,
    games: 0,
    fulfilled: [],
    joy: null,
    seen: null,
  };
}

/**
 * Counts the games since the last sync and opens a wish when it is due: no
 * open wish, at least 5 games since the last wish appeared, and at least 2
 * local days since then (none before the first wish). The first sync counts
 * the games already listed. A device clock that went back before the last
 * wish's day starts the 2 days again from today, so it never waits for a
 * date far away.
 */
export function syncWishes(
  state: WishState,
  games: readonly GameTick[],
  now: number,
): { state: WishState; opened: Wish | null } {
  const counted = state.seen === null ? games.length : 0;
  const { fresh, seen } = freshGames(state.seen, games);
  const next: WishState = { ...state, fulfilled: [...state.fulfilled], seen };
  next.games += fresh.length + counted;
  const today = dayOf(now);
  if (next.lastDay && daysBetween(next.lastDay, today) < 0) next.lastDay = today;
  const daysOk = !next.lastDay || daysBetween(next.lastDay, today) >= WISH_AFTER_DAYS;
  if (next.open || next.games < WISH_AFTER_GAMES || !daysOk) return { state: next, opened: null };
  const wish = WISHES[next.made % WISHES.length];
  next.open = { id: wish.id, day: today };
  next.made++;
  next.lastDay = today;
  next.games = 0;
  return { state: next, opened: wish };
}

/** The open wish fulfilled (paying is the purchase's, purchases.ts): joy and a sticker. */
export function fulfil(state: WishState, now: number): WishState {
  if (!state.open) return state;
  const id = state.open.id;
  return {
    ...state,
    open: null,
    fulfilled: state.fulfilled.includes(id) ? [...state.fulfilled] : [...state.fulfilled, id],
    joy: { id, day: dayOf(now) },
  };
}

/** The friend glad today, or null. */
export const joyToday = (state: WishState, now: number): Wish | null =>
  (state.joy && state.joy.day === dayOf(now) && getWish(state.joy.id)) || null;

export function normalizeWishes(raw: unknown): WishState {
  const state = emptyWishes();
  if (!isRecord(raw) || raw.version !== 1) return state;
  const dayed = (v: unknown): { id: string; day: string } | null =>
    isRecord(v) &&
    typeof v.id === 'string' &&
    getWish(v.id) &&
    typeof v.day === 'string' &&
    DAY_PATTERN.test(v.day)
      ? { id: v.id, day: v.day }
      : null;
  state.open = dayed(raw.open);
  state.joy = dayed(raw.joy);
  if (isCount(raw.made)) state.made = raw.made;
  if (typeof raw.lastDay === 'string' && DAY_PATTERN.test(raw.lastDay)) state.lastDay = raw.lastDay;
  if (isCount(raw.games)) state.games = raw.games;
  if (Array.isArray(raw.fulfilled))
    for (const id of raw.fulfilled)
      if (typeof id === 'string' && getWish(id) && !state.fulfilled.includes(id))
        state.fulfilled.push(id);
  state.seen = parseSeen(raw.seen);
  return state;
}
