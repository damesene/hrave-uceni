/**
 * A practice round (accounts plan, A13) played with the existing games: the
 * items chosen by `choosePractice` (`src/lib/progress/practice.ts`) turned
 * into the rounds of the Quiz, Příklady and the clock, and the names the end
 * screen gives the items that got better. Pure, randomness injected.
 */
import type { Word } from '#lib/content/types.js';
import type { Language } from '#lib/speech/tts.js';
import { KIND_NAMES } from '#lib/curriculum/games.js';
import {
  CLOCK_TASKS,
  CLOCK_TIME_KINDS,
  CLOCK_VARIANTS,
  clockTimeKind,
  type ClockTimeKind,
  type ItemKey,
} from '#lib/progress/items.js';
import { pick, type Random } from '#lib/utils.js';
import { OP_SIGN, type Problem } from './math/problems.js';
import {
  roundHours,
  roundMinutes,
  type ClockKind,
  type ClockRound,
  type ClockTask,
} from './world/clock.js';

/** A Quiz question of a practice round: the word and the language it is asked in. */
export interface QuizRound {
  word: Word;
  /** `cs`: Czech shown, English chosen (`cs-en`); `en` the other way (`en-cs`). */
  primary: Language;
}

/** A clock round of a practice round: each round its own clock (digital or analog). */
export interface KindRound extends ClockRound {
  kind: ClockKind;
}

/** The words of a grade, each once (a word in two units is the same entry). */
export function gradeWords(categories: readonly { words: readonly Word[] }[]): Word[] {
  const byId = new Map<string, Word>();
  for (const c of categories) for (const w of c.words) if (!byId.has(w.id)) byId.set(w.id, w);
  return [...byId.values()];
}

const ENGLISH_KEY = /^en:([a-z0-9-]+):(cs-en|en-cs)$/;
const MATH_KEY = /^math:(\d+)([+-])(\d+)$/;
const CLOCK_KEY = new RegExp(
  `^clock:(${CLOCK_VARIANTS.join('|')}):(${CLOCK_TASKS.join('|')}):(${CLOCK_TIME_KINDS.join('|')})$`,
);

/** A played English item's word and question language, or null (unknown word, `say`). */
function englishRound(key: ItemKey, words: ReadonlyMap<string, Word>): QuizRound | null {
  const m = ENGLISH_KEY.exec(key);
  const word = m && words.get(m[1]);
  return word ? { word, primary: m[2] === 'cs-en' ? 'cs' : 'en' } : null;
}

/** The Quiz questions of the played items whose word the grade has. */
export function quizRounds(keys: readonly ItemKey[], words: readonly Word[]): QuizRound[] {
  const byId = new Map(words.map((w) => [w.id, w]));
  return keys.map((k) => englishRound(k, byId)).filter((r): r is QuizRound => r !== null);
}

/** A math fact as a Příklady problem, or null (not a fact, a negative result). */
export function factProblem(key: ItemKey): Problem | null {
  const m = MATH_KEY.exec(key);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[3]);
  if (m[2] === '+') return { op: 'add', a, b, answer: a + b };
  return a >= b ? { op: 'sub', a, b, answer: a - b } : null;
}

export const problemRoundsOf = (keys: readonly ItemKey[]): Problem[] =>
  keys.map(factProblem).filter((p): p is Problem => p !== null);

/** The minutes of a kind of time on the 5-minute grid ("quarter": 15 and 45). */
export const minutesOfKind = (kind: ClockTimeKind): number[] =>
  roundMinutes(5).filter((m) => clockTimeKind(m) === kind);

/** A clock item as a round: its clock and task, a time of its kind (hour drawn as the game draws it). */
export function clockRoundOf(key: ItemKey, random: Random): KindRound | null {
  const m = CLOCK_KEY.exec(key);
  if (!m) return null;
  const kind = m[1] as ClockKind;
  return {
    kind,
    task: m[2] as ClockTask,
    time: {
      hours: pick(roundHours(kind), random),
      minutes: pick(minutesOfKind(m[3] as ClockTimeKind), random),
    },
  };
}

export const clockRoundsOf = (keys: readonly ItemKey[], random: Random): KindRound[] =>
  keys.map((k) => clockRoundOf(k, random)).filter((r): r is KindRound => r !== null);

/** A question of the mixed watering round, as the game of its subject plays it. */
export type MixedQuestion =
  | { subject: 'english'; item: ItemKey; quiz: QuizRound }
  | { subject: 'math'; item: ItemKey; problem: Problem }
  | { subject: 'world'; item: ItemKey; clock: KindRound };

/**
 * The watering round's items as questions, in their order: an English item
 * a Quiz question, a fact a Příklady problem, a clock task a clock (its time
 * drawn now). An item that cannot be asked (a word the grade no longer has)
 * is left out.
 */
export function mixedQuestions(
  items: readonly { play: ItemKey }[],
  words: readonly Word[],
  random: Random,
): MixedQuestion[] {
  const byId = new Map(words.map((w) => [w.id, w]));
  const out: MixedQuestion[] = [];
  for (const { play } of items) {
    const quiz = englishRound(play, byId);
    if (quiz) {
      out.push({ subject: 'english', item: play, quiz });
      continue;
    }
    const problem = factProblem(play);
    if (problem) {
      out.push({ subject: 'math', item: play, problem });
      continue;
    }
    const clock = clockRoundOf(play, random);
    if (clock) out.push({ subject: 'world', item: play, clock });
  }
  return out;
}

const CLOCK_KIND_WORDS: Record<ClockTimeKind, string> = {
  hour: 'celé hodiny',
  half: 'půl',
  quarter: 'čtvrt a tři čtvrtě',
  five: 'minuty po pěti',
};
const CLOCK_TASK_WORDS: Record<ClockTask, string> = {
  'to-clock': 'nastavit',
  'to-words': 'přečíst',
};

/**
 * What the end screen calls an item that got better: a word as asked
 * ("🐱 kočka → cat"), a fact ("7 + 8"), a kind of clock task ("Ručičkové
 * hodiny: přečíst půl"); null for a word the grade no longer has.
 */
export function itemLabel(key: ItemKey, words: readonly Word[]): string | null {
  const english = englishRound(key, new Map(words.map((w) => [w.id, w])));
  if (english) {
    const { word, primary } = english;
    return primary === 'cs'
      ? `${word.emoji} ${word.cz} → ${word.en}`
      : `${word.emoji} ${word.en} → ${word.cz}`;
  }
  const problem = factProblem(key);
  if (problem) return `${problem.a} ${OP_SIGN[problem.op]} ${problem.b}`;
  const clock = CLOCK_KEY.exec(key);
  if (clock) {
    const [, variant, task, kind] = clock as unknown as [
      string,
      ClockKind,
      ClockTask,
      ClockTimeKind,
    ];
    return `${KIND_NAMES[variant]}: ${CLOCK_TASK_WORDS[task]} ${CLOCK_KIND_WORDS[kind]}`;
  }
  return null;
}

/**
 * The end screen's line for what got better, without a gendered verb (A15):
 * "Lepší v 1 věci", "Lepší ve 4 věcech", "Lepší v 5 věcech".
 */
export function betterText(n: number): string {
  const prep = n >= 2 && n <= 4 ? 've' : 'v';
  return `Lepší ${prep} ${n} ${n === 1 ? 'věci' : 'věcech'}`;
}
