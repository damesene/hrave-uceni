/**
 * The garden, the feeder and the wishes in the wallet (F6b): three parts of
 * nest.json (`walletPart`), so they sync across devices and `user:rebuild`
 * makes them again from the ledger like the acorns.
 *
 * - `gardens`: a garden per grade (`GardenState`), by grade id;
 * - `feeder` and `wishes`: one per child (user level).
 *
 * Everything that happens "with a game" (rain, weeds, fruit, the visitor, a
 * new wish, the water of a watering round, a weed pulled) follows the game
 * lines of the ledger (`tickYard`), never the clock: the API, the browser
 * and the rebuild read the same lines and get the same state. Pure,
 * relative imports only.
 */
import {
  emptyGarden,
  normalizeGarden,
  pullWeed,
  rain,
  water,
  type GardenState,
} from '../garden/garden.js';
import { emptyFeeder, normalizeFeeder, visit, type FeederState } from '../nest/feeder.js';
import { countGame, emptyWishes, normalizeWishes, type WishState } from '../nest/wishes.js';
import type { LedgerEntry } from '../progress/files.js';
import { walletPart, withPart, type WalletFile, type WalletPart } from './wallet.js';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const GRADE = /^[0-9]{1,2}$/;

/** The gardens by grade id; a grade not listed has the empty garden. */
export const GARDENS: WalletPart<Record<string, GardenState>> = {
  key: 'gardens',
  empty: () => ({}),
  normalize(raw) {
    const out: Record<string, GardenState> = {};
    if (isRecord(raw))
      for (const [grade, garden] of Object.entries(raw))
        if (GRADE.test(grade)) out[grade] = normalizeGarden(garden, grade);
    return out;
  },
};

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

export const gardenOf = (wallet: Parts, grade: string): GardenState =>
  walletPart(wallet, GARDENS)[grade] ?? emptyGarden(grade);

export const withGarden = (wallet: WalletFile, grade: string, garden: GardenState): WalletFile =>
  withPart(wallet, GARDENS, { ...walletPart(wallet, GARDENS), [grade]: garden });

export const feederOf = (wallet: Parts): FeederState => walletPart(wallet, FEEDER);
export const wishesOf = (wallet: Parts): WishState => walletPart(wallet, WISHES);

/** The garden's own rounds (`LedgerEntry.gd`): a watering, or one weed's question. */
export type GardenRound = 'water' | 'weed';

/**
 * The wallet after the game lines of a batch (`why: 'game'`, in order), each
 * one game finished:
 * - in its grade's garden (`gr`): a watering round adds a drop per question
 *   answered (`a`), a weed's round all right (`r` = `a`) pulls a weed, any
 *   other game is rain (half a step, every 4th a weed, every 5th fruit);
 * - the feeder: food in it brings its visitor on the game's local day (`d`);
 * - the wishes: counted, a new wish when due.
 * Garden rounds count for the feeder and the wishes like any game. Other
 * lines are left out.
 */
export function tickYard(wallet: WalletFile, lines: readonly LedgerEntry[]): WalletFile {
  const games = lines.filter((e) => e.why === 'game');
  if (!games.length) return wallet;
  const gardens = { ...walletPart(wallet, GARDENS) };
  let feeder = feederOf(wallet);
  let wishes = wishesOf(wallet);
  for (const e of games) {
    const day = e.d ?? e.at.slice(0, 10);
    if (e.gr !== undefined) {
      const garden = gardens[e.gr] ?? emptyGarden(e.gr);
      gardens[e.gr] =
        e.gd === 'water'
          ? water(garden, e.a ?? 0).state
          : e.gd === 'weed'
            ? (e.a ?? 0) > 0 && e.r === e.a
              ? pullWeed(garden)
              : garden
            : rain(garden);
    }
    feeder = visit(feeder, day);
    wishes = countGame(wishes, day);
  }
  return withPart(withPart(withPart(wallet, GARDENS, gardens), FEEDER, feeder), WISHES, wishes);
}
