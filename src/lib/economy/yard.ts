/**
 * The garden, the feeder and the wishes in the wallet (F6b): three parts of
 * nest.json (`walletPart`), so they sync across devices and `user:rebuild`
 * makes them again from the ledger like the acorns.
 *
 * - `garden`: the account's garden (`GardenState`: an area per grade, the
 *   can, the weeds, the basket; "Garden v2"); the first gardens (`gardens`,
 *   one per grade) are read once into it and kept as they were;
 * - `feeder` and `wishes`: one per child (user level).
 *
 * Everything that happens "with a game" (sunshine, weeds, fruit, the visitor, a
 * new wish, the water of a watering round, a weed pulled) follows the game
 * lines of the ledger (`tickYard`), never the clock: the API, the browser
 * and the rebuild read the same lines and get the same state. Pure,
 * relative imports only.
 */
import {
  emptyGarden,
  fromFirstGardens,
  normalizeGarden,
  openFirstArea,
  pullWeed,
  sunshine,
  water,
  type GardenState,
} from '../garden/garden.js';
import { emptyFeeder, normalizeFeeder, visit, type FeederState } from '../nest/feeder.js';
import {
  countGame,
  emptyWishes,
  forOwned,
  normalizeWishes,
  type WishState,
} from '../nest/wishes.js';
import type { LedgerEntry } from '../progress/files.js';
import { walletPart, withPart, type WalletFile, type WalletPart } from './wallet.js';

/** The account's garden (version 2). */
export const GARDEN: WalletPart<GardenState> = {
  key: 'garden',
  empty: emptyGarden,
  normalize: normalizeGarden,
};

/** The first gardens (F6b, by grade): read only, kept in the file as they were. */
export const FIRST_GARDENS_KEY = 'gardens';

export const FEEDER: WalletPart<FeederState> = {
  key: 'feeder',
  empty: emptyFeeder,
  normalize: normalizeFeeder,
};

export const WISHES: WalletPart<WishState> = {
  key: 'wishes',
  empty: emptyWishes,
  normalize: normalizeWishes,
};

type Parts = Pick<WalletFile, 'parts'>;

/**
 * The garden as stored, or the first gardens moved over (never lost: they
 * stay in the file under their own key), or the empty garden.
 */
export function gardenOf(wallet: Parts): GardenState {
  if (wallet.parts?.[GARDEN.key] !== undefined) return walletPart(wallet, GARDEN);
  const first = wallet.parts?.[FIRST_GARDENS_KEY];
  return first === undefined ? emptyGarden() : fromFirstGardens(first);
}

export const withGarden = (wallet: WalletFile, garden: GardenState): WalletFile =>
  withPart(wallet, GARDEN, garden);

export const feederOf = (wallet: Parts): FeederState => walletPart(wallet, FEEDER);
/** The wishes, an open wish of a friend not owned dropped (only owned friends wish). */
export const wishesOf = (wallet: Parts & Pick<WalletFile, 'nest'>): WishState =>
  forOwned(walletPart(wallet, WISHES), wallet.nest.owned);

/** The garden's own rounds (`LedgerEntry.gd`): a watering, or one weed's question. */
export type GardenRound = 'water' | 'weed';

/**
 * The wallet after the game lines of a batch (`why: 'game'`, in order), each
 * one game finished:
 * - the garden: the first game of a grade with an area opens that area free
 *   when none is open yet (`gr`); a watering round adds a drop per question
 *   answered (`a`), a weed's round all right (`r` = `a`) pulls a weed, any
 *   other game is sunshine on every area (half a step, every 4th a weed, every
 *   5th produce);
 * - the feeder: food in it brings its visitor on the game's local day (`d`);
 * - the wishes: counted, a new wish when due.
 * Garden rounds count for the feeder and the wishes like any game (a mixed
 * watering round once: its parts, `pt`, only water). Other lines are left out.
 */
export function tickYard(wallet: WalletFile, lines: readonly LedgerEntry[]): WalletFile {
  const games = lines.filter((e) => e.why === 'game');
  if (!games.length) return wallet;
  let garden = gardenOf(wallet);
  let feeder = feederOf(wallet);
  let wishes = wishesOf(wallet);
  for (const e of games) {
    const day = e.d ?? e.at.slice(0, 10);
    if (e.gr !== undefined) {
      garden = openFirstArea(garden, e.gr);
      garden =
        e.gd === 'water'
          ? water(garden, e.a ?? 0).state
          : e.gd === 'weed'
            ? (e.a ?? 0) > 0 && e.r === e.a
              ? pullWeed(garden)
              : garden
            : sunshine(garden);
    }
    // A part of a mixed watering round counts once, with its last game.
    if (e.pt) continue;
    feeder = visit(feeder, day);
    wishes = countGame(wishes, day, wallet.nest.owned);
  }
  return withPart(withPart(withGarden(wallet, garden), FEEDER, feeder), WISHES, wishes);
}
