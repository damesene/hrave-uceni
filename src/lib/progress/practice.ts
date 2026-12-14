/**
 * "Procvičit, co mi nejde" (accounts plan, A13, F4): which items a practice
 * round asks, chosen in the browser from the progress shown (no request).
 * Pure, relative imports only, randomness injected.
 *
 * A round is up to 10 items of one subject (each subject plays as its own
 * game): about 6 "nejde mi" or "zopakovat" (a known item past its review
 * interval), 3 "učím se" and 1 "umím", so it is never all hard things. A tier with too
 * few fills from the others (hard first, then learning, then known); never
 * the same item twice, and in English never the same word twice.
 */
import { effectiveLevel, MAX_LEVEL } from './apply.js';
import { isDue } from './review.js';
import type { ItemProgress, ProgressFile } from './files.js';
import type { ItemKey } from './items.js';
import { PROGRESS_SUBJECTS, type ProgressSubject } from './summary.js';

export const PRACTICE_SIZE = 10;
/** The mix of a full round: hard (or due again), learning, known. */
export const PRACTICE_MIX = { weak: 6, learning: 3, known: 1 } as const;
/**
 * The variant a practice round is recorded with (`english:quiz:practice`):
 * the history says it was practice, and the stars on the normal cards
 * (their own variants) never change for it.
 */
export const PRACTICE_VARIANT = 'practice';

/** `weak`: "nejde mi" (level 1) or "zopakovat" (known, past its review interval, `isDue`). */
export type PracticeTier = keyof typeof PRACTICE_MIX;
const TIERS: readonly PracticeTier[] = ['weak', 'learning', 'known'];

export interface PracticeItem {
  /** The item that made the choice. */
  key: ItemKey;
  /**
   * The item played and recorded: the same, except an English `say` item
   * (Speech), which the Quiz plays as `cs-en` (Czech shown, English chosen).
   */
  play: ItemKey;
  tier: PracticeTier;
}

/** The tier of a played item now, or null when never played. */
export function practiceTier(
  item: Pick<ItemProgress, 'l' | 't' | 'i'>,
  now: number,
): PracticeTier | null {
  if (item.l === 0) return null;
  const level = effectiveLevel(item, now);
  if (level === 1 || isDue(item, now)) return 'weak';
  return level >= MAX_LEVEL ? 'known' : 'learning';
}

/** The subject of an item key. */
export function itemSubject(key: ItemKey): ProgressSubject | null {
  const kind = key.slice(0, key.indexOf(':'));
  return kind === 'en' ? 'english' : kind === 'math' ? 'math' : kind === 'clock' ? 'world' : null;
}

/** What a round plays for an item: `say` (Speech) is asked in the Quiz as `cs-en`. */
export const playedItem = (key: ItemKey): ItemKey =>
  key.startsWith('en:') && key.endsWith(':say') ? `${key.slice(0, -'say'.length)}cs-en` : key;

/** The group an item belongs to in a round: a word in English (one direction per round), else the item. */
const groupOf = (key: ItemKey): string => (key.startsWith('en:') ? key.split(':')[1] : key);

/** Whether an item can be played (its word is in the grade, its clock variant enabled). */
export type Playable = (play: ItemKey) => boolean;

/**
 * The candidates of a subject, one per group: in English the word's hardest
 * direction played (tier first, then the lower level).
 */
export function practiceCandidates(
  progress: Pick<ProgressFile, 'items'>,
  subject: ProgressSubject,
  now: number,
  playable: Playable,
): PracticeItem[] {
  const best = new Map<string, { item: PracticeItem; rank: number }>();
  for (const [key, progressItem] of Object.entries(progress.items)) {
    if (itemSubject(key) !== subject) continue;
    const tier = practiceTier(progressItem, now);
    const play = playedItem(key);
    if (!tier || !playable(play)) continue;
    const rank = TIERS.indexOf(tier) * 10 + effectiveLevel(progressItem, now);
    const group = groupOf(key);
    const old = best.get(group);
    if (!old || rank < old.rank || (rank === old.rank && key < old.item.key))
      best.set(group, { item: { key, play, tier }, rank });
  }
  // A fixed order before shuffling, so the same seed always gives the same round.
  return [...best.values()].map((b) => b.item).sort((a, b) => (a.key < b.key ? -1 : 1));
}

const always: Playable = () => true;

/**
 * How many things wait in each subject: the hard ones and the ones due
 * again (English by word, math by fact, the clock by kind of task). The
 * "Můj pokrok" tile shows these; a subject with none has nothing to practise.
 */
export function practiceCounts(
  progress: Pick<ProgressFile, 'items'>,
  now: number,
  playable: Playable = always,
): Record<ProgressSubject, number> {
  return Object.fromEntries(
    PROGRESS_SUBJECTS.map((s) => [
      s,
      practiceCandidates(progress, s, now, playable).filter((c) => c.tier === 'weak').length,
    ]),
  ) as Record<ProgressSubject, number>;
}

function shuffled<T>(list: readonly T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * A practice round of `subject`: empty when nothing waits (no hard item), so
 * a round always has something to get better at. The first item is an easier
 * one when there is one, so a round starts with a success.
 */
export function choosePractice(
  progress: Pick<ProgressFile, 'items'>,
  subject: ProgressSubject,
  now: number,
  random: () => number,
  playable: Playable = always,
  size: number = PRACTICE_SIZE,
): PracticeItem[] {
  const all = practiceCandidates(progress, subject, now, playable);
  const pools = Object.fromEntries(
    TIERS.map((t) => [
      t,
      shuffled(
        all.filter((c) => c.tier === t),
        random,
      ),
    ]),
  ) as Record<PracticeTier, PracticeItem[]>;
  if (pools.weak.length === 0) return [];
  const scale = size / PRACTICE_SIZE;
  const chosen: PracticeItem[] = [];
  for (const t of TIERS) chosen.push(...pools[t].splice(0, Math.round(PRACTICE_MIX[t] * scale)));
  for (const t of TIERS) chosen.push(...pools[t].splice(0, size - chosen.length));
  const round = shuffled(chosen.slice(0, size), random);
  const easy = round.findIndex((c) => c.tier !== 'weak');
  if (easy > 0) [round[0], round[easy]] = [round[easy], round[0]];
  return round;
}

/** The levels now of the items a round plays (0 when never played), before it starts. */
export function levelsOf(
  progress: Pick<ProgressFile, 'items'>,
  keys: readonly ItemKey[],
  now: number,
): Record<ItemKey, number> {
  return Object.fromEntries(
    keys.map((k) => {
      const item = progress.items[k];
      return [k, item ? effectiveLevel(item, now) : 0];
    }),
  );
}

/** The items whose level went up since `before` (a known item stays known: not "better"). */
export function improvedItems(
  before: Record<ItemKey, number>,
  after: Pick<ProgressFile, 'items'>,
  now: number,
): ItemKey[] {
  const levels = levelsOf(after, Object.keys(before), now);
  return Object.keys(before).filter((k) => levels[k] > before[k]);
}
