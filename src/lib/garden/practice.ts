/**
 * What the garden asks (accounts plan, F6b): the watering can's round and
 * the weeds' questions, chosen from the progress shown, like "Procvičit, co
 * mi nejde" (F4) and with its choice. Pure, randomness injected, relative
 * imports only.
 */
import { currentLevel, MAX_LEVEL } from '../progress/apply.js';
import type { ProgressFile } from '../progress/files.js';
import type { ItemKey } from '../progress/items.js';
import {
  choosePractice,
  itemSubject,
  playedItem,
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
 * The items a weed may ask about, best first: known items due again (a known
 * item not seen for 14 days, or one reached "umím" and dropped since), then
 * known items, the least recently seen first. Each as played (`say` asked as
 * `cs-en`), each once. Deterministic: the same progress gives the same list.
 */
export function weedCandidates(
  progress: Pick<ProgressFile, 'items'>,
  now: number,
  playable: Playable = () => true,
): ItemKey[] {
  const ranked: { play: ItemKey; due: boolean; t: string }[] = [];
  for (const [key, item] of Object.entries(progress.items)) {
    const reached = item.l >= MAX_LEVEL || item.s === 2 || item.s === 3;
    if (!reached || item.l === 0) continue;
    const play = playedItem(key);
    if (!playable(play)) continue;
    ranked.push({ play, due: currentLevel(item, now) < MAX_LEVEL, t: item.t ?? '' });
  }
  ranked.sort(
    (a, b) =>
      Number(b.due) - Number(a.due) || a.t.localeCompare(b.t) || a.play.localeCompare(b.play),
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
export const WEED_VARIANT = 'garden-weed';

/** The garden's round a variant is, if any. */
export const GARDEN_ROUNDS: Readonly<Record<string, 'water' | 'weed'>> = {
  [GARDEN_VARIANT]: 'water',
  [WEED_VARIANT]: 'weed',
};
