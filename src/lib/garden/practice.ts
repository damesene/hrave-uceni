/**
 * What the garden asks (accounts plan, F6b): the watering can's round and
 * the weeds' questions, chosen from the progress shown, like "Procvičit, co
 * mi nejde" (F4) and with its choice. Pure, randomness injected, relative
 * imports only.
 */
import { effectiveLevel, MAX_LEVEL } from '../progress/apply.js';
import type { ProgressFile } from '../progress/files.js';
import type { ItemKey } from '../progress/items.js';
import {
  choosePractice,
  itemSubject,
  playedItem,
  practiceCounts,
  type Playable,
  type PracticeItem,
} from '../progress/practice.js';
import type { ProgressSubject } from '../progress/summary.js';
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

/**
 * The items a weed may ask about, best first: known items due again (past
 * the review interval, or reached "umím" and dropped since), then known
 * items, the least recently seen first, then (owner, 2026-12-14: a weed
 * blocks a plant, so it always has a question) any other item played, the
 * least recently seen first. Each as played (`say` asked as `cs-en`), each
 * once. Deterministic: the same progress gives the same list.
 */
export function weedCandidates(
  progress: Pick<ProgressFile, 'items'>,
  now: number,
  playable: Playable = () => true,
): ItemKey[] {
  const ranked: { play: ItemKey; reached: boolean; due: boolean; t: string }[] = [];
  for (const [key, item] of Object.entries(progress.items)) {
    const reached = item.l >= MAX_LEVEL || item.s === 2 || item.s === 3;
    if (item.l === 0) continue;
    const play = playedItem(key);
    if (!playable(play)) continue;
    const due = reached && effectiveLevel(item, now) < MAX_LEVEL;
    ranked.push({ play, reached, due, t: item.t ?? '' });
  }
  ranked.sort(
    (a, b) =>
      Number(b.reached) - Number(a.reached) ||
      Number(b.due) - Number(a.due) ||
      a.t.localeCompare(b.t) ||
      a.play.localeCompare(b.play),
  );
  return [...new Set(ranked.map((r) => r.play))];
}

/**
 * The variants the garden's rounds are recorded with: a watering round
 * `english:quiz:garden`, a weed's question `math:problems:garden-weed`. The
 * history says it was the garden; the stars on the normal cards and "Něco
 * nového" never count them; they earn like a practice round (earn.ts) and
 * water the garden or pull a weed instead of the sunshine (`tickYard`).
 */
export const GARDEN_VARIANT = 'garden';
/** A weed's question names its weed (its index in the garden's `weeds`): `garden-weed-0`. */
export const weedVariant = (index: number): string => `garden-weed-${index}`;

const WEED = /^garden-weed-(\d)$/;

/** The garden's round a variant is, if any: a watering, or the weed it pulls. */
export function gardenRound(
  variant: string | undefined,
): { kind: 'water' } | { kind: 'weed'; weed: number } | undefined {
  if (variant === GARDEN_VARIANT) return { kind: 'water' };
  const weed = variant !== undefined ? WEED.exec(variant) : null;
  return weed ? { kind: 'weed', weed: Number(weed[1]) } : undefined;
}
