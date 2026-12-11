/**
 * Pure round generators for the English games: no state, no DOM, randomness
 * injected. One rule holds everywhere: a round never shows two words that a
 * child could not tell apart, i.e. with the same English or the same Czech
 * text (homonyms such as `cold` / `cold-adj`, or synonyms sharing a word).
 */
import type { Language } from '#lib/speech/tts.js';
import type { Word } from '#lib/content/types.js';
import { pick, shuffle, type Random } from '#lib/utils.js';

const text = (w: Word, lang: Language) => (lang === 'en' ? w.en : w.cz).trim().toLowerCase();

/** True when the two words look alike in either language (and so cannot share a round). */
export function confusable(a: Word, b: Word): boolean {
  return a.id === b.id || text(a, 'en') === text(b, 'en') || text(a, 'cs') === text(b, 'cs');
}

/** The largest `minWords` of any game: pickRound always fills this many when it can. */
export const MIN_ROUND = 2;

/**
 * Up to `max` words in random order, no two confusable. Used for the Quiz,
 * True/False and Speech queues, the Pexeso board and the Memory Chain set.
 */
export function pickRound(
  words: readonly Word[],
  max: number,
  random: Random = Math.random,
): Word[] {
  // A greedy pass can block itself (a word confusable with two that are not
  // with each other), so a short round is retried a few times; the longest wins.
  let best: Word[] = [];
  for (let attempt = 0; attempt < 10 && best.length < max; attempt++) {
    const round: Word[] = [];
    for (const w of shuffle(words, random)) {
      if (round.length >= max) break;
      if (!round.some((r) => confusable(r, w))) round.push(w);
    }
    if (round.length > best.length) best = round;
    if (round.length === words.length) break;
  }
  // The menu promised a game of MIN_ROUND words (hasRound); never play fewer.
  const need = Math.min(max, MIN_ROUND);
  if (best.length < need) return findRound(shuffle(words, random), need) ?? best;
  return best;
}

/**
 * `size` words with no two confusable, in list order, or null when none exist.
 * An exact search: exponential in `size`, so only for a game's `minWords`
 * (at most 2, kept by games.test.ts).
 */
export function findRound(words: readonly Word[], size: number): Word[] | null {
  const kept: Word[] = [];
  const search = (from: number): boolean => {
    if (kept.length >= size) return true;
    for (let i = from; i < words.length; i++) {
      if (kept.some((k) => confusable(k, words[i]))) continue;
      kept.push(words[i]);
      if (search(i + 1)) return true;
      kept.pop();
    }
    return false;
  };
  return search(0) ? kept : null;
}

/** True when the words can fill a round of `size` (menus and game loads, with `minWords`). */
export const hasRound = (words: readonly Word[], size: number): boolean =>
  findRound(words, size) !== null;

/**
 * The options of a Quiz question: the answer and up to `count - 1` distractors
 * from `words`, none confusable with the answer or with each other, shuffled.
 */
export function quizOptions(
  answer: Word,
  words: readonly Word[],
  count = 4,
  random: Random = Math.random,
): Word[] {
  const options = [answer];
  for (const w of shuffle(words, random)) {
    if (options.length >= count) break;
    if (!options.some((o) => confusable(o, w))) options.push(w);
  }
  return shuffle(options, random);
}

export interface TrueFalseCard {
  word: Word;
  /** The word whose translation is shown instead (a wrong pairing), or null. */
  decoy: Word | null;
  /** The translation shown, in the target language. */
  shownText: string;
  isCorrect: boolean;
}

/**
 * True/False cards for `round`: about half show the right translation, the
 * rest a decoy's. A decoy's translation is never a valid translation of the
 * shown word (no word in `words` pairs the same question text with it); when
 * no such decoy exists the card shows the right translation.
 */
export function trueFalseCards(
  round: readonly Word[],
  words: readonly Word[],
  primary: Language,
  random: Random = Math.random,
): TrueFalseCard[] {
  const target: Language = primary === 'cs' ? 'en' : 'cs';
  const shown = (w: Word) => (target === 'en' ? w.en : w.cz);
  return round.map((word) => {
    const right: TrueFalseCard = { word, decoy: null, shownText: shown(word), isCorrect: true };
    if (random() < 0.5) return right;
    const question = text(word, primary);
    const validAnswers = new Set(
      words.filter((x) => text(x, primary) === question).map((x) => text(x, target)),
    );
    const decoys = words.filter((x) => x.id !== word.id && !validAnswers.has(text(x, target)));
    if (decoys.length === 0) return right;
    const decoy = pick(decoys, random);
    return { word, decoy, shownText: shown(decoy), isCorrect: false };
  });
}

export interface PexesoCard {
  id: number;
  type: 'cz' | 'en';
  /** The word this card shows one side of; both cards of a pair share it. */
  word: Word;
  text: string;
  flipped: boolean;
  matched: boolean;
  wrong: boolean;
  matchedEmoji: string | null;
}

/** A shuffled Pexeso board: a Czech and an English card for up to `pairs` words. */
export function pexesoBoard(
  words: readonly Word[],
  pairs: number,
  random: Random = Math.random,
): PexesoCard[] {
  let id = 0;
  const cards: PexesoCard[] = [];
  for (const word of pickRound(words, pairs, random)) {
    const shared = { word, flipped: false, matched: false, wrong: false, matchedEmoji: null };
    cards.push({ ...shared, id: id++, type: 'cz', text: word.cz });
    cards.push({ ...shared, id: id++, type: 'en', text: word.en });
  }
  return shuffle(cards, random);
}
