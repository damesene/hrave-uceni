/**
 * What the garden asks (accounts plan, F6b): the watering can's round and
 * the weeds' questions, chosen from the progress shown, like "Procvičit, co
 * mi nejde" (F4) and with its choice. Pure, randomness injected, relative
 * imports only.
 */
import { effectiveLevel } from '../progress/apply.js';
import type { ProgressFile } from '../progress/files.js';
import type { ItemKey } from '../progress/items.js';
import {
  choosePractice,
  itemSubject,
  playedItem,
  practiceCandidates,
  practiceCounts,
  type Playable,
  type PracticeItem,
} from '../progress/practice.js';
import type { ProgressSubject } from '../progress/summary.js';
import { cellKey, parseCellKey, type Cell } from './garden.js';
import { CAN_SIZE } from './seeds.js';

/** A watering round fills the can: one question a drop. */
export const WATERING_SIZE = CAN_SIZE;

/**
 * The questions of a watering round of `subject`: the practice choice (weak
 * items and items due again first, F4's mix) for `WATERING_SIZE` items.
 * With nothing hard waiting the can still works: then any played items of
 * the subject (all treated alike), so a child who knows everything can
 * water too. Empty only when nothing of the subject was played.
 */
export function chooseWatering(
  progress: Pick<ProgressFile, 'items'>,
  subject: ProgressSubject,
  now: number,
  random: () => number,
  playable?: Playable,
): PracticeItem[] {
  const round = choosePractice(progress, subject, now, random, playable, WATERING_SIZE);
  if (round.length > 0) return round;
  // Every played item as if it were hard: the same choice, one direction per word.
  const items = Object.fromEntries(
    Object.entries(progress.items)
      .filter(([, i]) => i.l > 0)
      .map(([k, i]) => [k, { ...i, l: 1, t: undefined }]),
  );
  return choosePractice({ items }, subject, now, random, playable, WATERING_SIZE);
}

/** A question of the mixed watering round: an item and the subject it is played in. */
export interface WateringItem extends PracticeItem {
  subject: ProgressSubject;
}

/**
 * The questions of the watering round (one can for the whole grade, "Garden
 * v2"): `WATERING_SIZE` items across `subjects`, each subject's chosen as F4
 * chooses (`chooseWatering`: weak and due items first, the played ones when
 * none waits). The subjects share the questions by how much waits in each
 * (`practiceCounts`; one with nothing waiting takes part only when no subject
 * has anything waiting, then all alike), one subject after another, and an
 * easier item first, so the round starts with a success. Empty only when
 * nothing of these subjects was played.
 */
export function chooseMixedWatering(
  progress: Pick<ProgressFile, 'items'>,
  subjects: readonly ProgressSubject[],
  now: number,
  random: () => number,
  playable?: Playable,
): WateringItem[] {
  const lists = new Map(
    subjects.map((s) => [
      s,
      chooseWatering(progress, s, now, random, playable).map((i) => ({ ...i, subject: s })),
    ]),
  );
  const counts = practiceCounts(progress, now, playable);
  const waiting = subjects.filter((s) => counts[s] > 0 && lists.get(s)!.length > 0);
  const taking = waiting.length ? waiting : subjects.filter((s) => lists.get(s)!.length > 0);
  const weight = (s: ProgressSubject) => (waiting.length ? counts[s] : 1);
  // Seats by the largest share (D'Hondt): the subject with the most waiting per seat next.
  const seats = new Map(taking.map((s) => [s, 0]));
  for (let n = 0; n < WATERING_SIZE; n++) {
    let best: ProgressSubject | null = null;
    for (const s of taking) {
      if (seats.get(s)! >= lists.get(s)!.length) continue;
      if (best === null || weight(s) / (seats.get(s)! + 1) > weight(best) / (seats.get(best)! + 1))
        best = s;
    }
    if (best === null) break;
    seats.set(best, seats.get(best)! + 1);
  }
  // One subject after another, the one with the most seats first.
  const order = [...taking].sort((a, b) => seats.get(b)! - seats.get(a)!);
  const queues = order.map((s) => lists.get(s)!.slice(0, seats.get(s)!));
  const round: WateringItem[] = [];
  while (queues.some((q) => q.length)) for (const q of queues) if (q.length) round.push(q.shift()!);
  const easy = round.findIndex((i) => i.tier !== 'weak');
  if (easy > 0) round.unshift(...round.splice(easy, 1));
  return round;
}

/** The subjects a watering round can be played in (something of it was played). */
export function wateringSubjects(
  progress: Pick<ProgressFile, 'items'>,
  subjects: readonly ProgressSubject[],
  playable?: Playable,
): ProgressSubject[] {
  return subjects.filter((s) =>
    Object.entries(progress.items).some(
      ([k, i]) => i.l > 0 && itemSubject(k) === s && (!playable || playable(playedItem(k))),
    ),
  );
}

const TIER_ORDER = { weak: 0, learning: 1, known: 2 } as const;

/**
 * A math fact with nothing to work out (owner, 2026-12-14): `n + 0`,
 * `0 + n`, `n − 0`, `n − n`. A weed asks one only when nothing else is left.
 */
export function trivialFact(key: ItemKey): boolean {
  const m = /^math:(\d+)([+-])(\d+)$/.exec(key);
  if (!m) return false;
  const [a, op, b] = [Number(m[1]), m[2], Number(m[3])];
  return b === 0 || (op === '+' && a === 0) || (op === '-' && a === b);
}

/** A stable number from a text (FNV-1a), the weed's own seed. */
function seedOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** How many of the best items a weed chooses among (by its seed). */
export const WEED_CHOICE = 4;

/**
 * The item each weed's question asks (owner, 2026-12-14: weeds are what the
 * child needs to practise), in the order of `weeds`; null where nothing is
 * left to ask. The same priority as "Procvičit, co mi nejde"
 * (`practiceCandidates`, F4's tiers): hard items and known items due again,
 * then learning items, then known items, the least recently seen first; a
 * trivial fact (`trivialFact`) only when nothing else is left; the item
 * played last not again while another can be asked. The weeds up together
 * ask different subjects where there are several (the least asked subject
 * next) and never the same item. Each weed chooses among the `WEED_CHOICE`
 * best by its own seed (its cell and the game count it came at), so its
 * question stays while nothing changes and two weeds differ. Deterministic
 * and pure: the browser, the dev account and the tests agree; weeds are
 * taken in the order they came, so a later weed never changes an earlier
 * one's question.
 */
export function weedItems(
  weeds: readonly { area: string; col: number; row: number; at: number }[],
  progress: Pick<ProgressFile, 'items'>,
  subjects: readonly ProgressSubject[],
  now: number,
  playable: Playable = () => true,
): (ItemKey | null)[] {
  const seen = (key: ItemKey) => progress.items[key]?.t ?? '';
  let last: ItemKey | null = null;
  for (const [key, item] of Object.entries(progress.items))
    if (item.l > 0 && (last === null || (item.t ?? '') > seen(last))) last = playedItem(key);
  const pools = new Map<ProgressSubject, PracticeItem[]>();
  for (const s of subjects) {
    const pool = practiceCandidates(progress, s, now, playable).sort(
      (x, y) =>
        Number(trivialFact(x.play)) - Number(trivialFact(y.play)) ||
        TIER_ORDER[x.tier] - TIER_ORDER[y.tier] ||
        effectiveLevel(progress.items[x.key]!, now) - effectiveLevel(progress.items[y.key]!, now) ||
        seen(x.key).localeCompare(seen(y.key)) ||
        (x.play < y.play ? -1 : x.play > y.play ? 1 : 0),
    );
    // The item played last only when nothing else of the subject is left.
    const fresh = pool.filter((c) => c.play !== last);
    if (pool.length)
      pools.set(s, fresh.length ? [...fresh, ...pool.filter((c) => c.play === last)] : pool);
  }
  const order = weeds
    .map((w, i) => ({ w, i }))
    .sort(
      (x, y) =>
        x.w.at - y.w.at ||
        x.w.area.localeCompare(y.w.area) ||
        x.w.col - y.w.col ||
        x.w.row - y.w.row,
    );
  const out: (ItemKey | null)[] = weeds.map(() => null);
  const used = new Set<ItemKey>();
  const asked = new Map<ProgressSubject, number>();
  for (const { w, i } of order) {
    const seed = seedOf(`${w.area}-${w.col}-${w.row}-${w.at}`);
    const left = (s: ProgressSubject) => pools.get(s)!.filter((c) => !used.has(c.play));
    const open = [...pools.keys()].filter((s) => left(s).length > 0);
    if (!open.length) continue;
    const fewest = Math.min(...open.map((s) => asked.get(s) ?? 0));
    const choice = open.filter((s) => (asked.get(s) ?? 0) === fewest);
    const subject = choice[seed % choice.length]!;
    const pool = left(subject);
    // The best band: the same kind (trivial or not) and tier as the best left.
    const top = pool[0]!;
    const same = pool.filter(
      (c) => trivialFact(c.play) === trivialFact(top.play) && c.tier === top.tier,
    );
    const fresh = same.filter((c) => c.play !== last);
    const band = (fresh.length ? fresh : same).slice(0, WEED_CHOICE);
    const picked = band[Math.floor(seed / 7) % band.length]!;
    out[i] = picked.play;
    used.add(picked.play);
    asked.set(subject, (asked.get(subject) ?? 0) + 1);
  }
  return out;
}

/**
 * The variants the garden's rounds are recorded with: a watering round
 * `english:quiz:garden`, a weed's question `math:problems:garden-weed-flowerbed-0-1`. The
 * history says it was the garden; the stars on the normal cards and "Něco
 * nového" never count them; they earn like a practice round (earn.ts) and
 * water the garden or pull a weed instead of the sunshine (`tickYard`).
 */
export const GARDEN_VARIANT = 'garden';
/** A weed's question names its weed's cell: `garden-weed-flowerbed-0-1` (`cellKey`). */
export const weedVariant = (cell: Cell): string => `garden-weed-${cellKey(cell)}`;

/** The garden's round a variant is, if any: a watering, or the weed (its cell) it pulls. */
export function gardenRound(
  variant: string | undefined,
): { kind: 'water' } | { kind: 'weed'; weed: Cell } | undefined {
  if (variant === GARDEN_VARIANT) return { kind: 'water' };
  if (!variant?.startsWith('garden-weed-')) return undefined;
  const weed = parseCellKey(variant.slice('garden-weed-'.length));
  return weed ? { kind: 'weed', weed } : undefined;
}
