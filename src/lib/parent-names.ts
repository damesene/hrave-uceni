/**
 * Names in the parent view (F3): games, their variants and items in Czech
 * words, from the registry and the shown grade's English words (loaded with
 * the page from the static content, no API request). The account's history
 * holds every grade: a game of another grade says which ("· 2. třída"), and
 * its English unit by id (the shown grade's units are other words).
 */
import type { Category, Word } from '#lib/content/types.js';
import { CUSTOM_WORD_SET } from '#lib/content/types.js';
import { gameDef, KIND_NAMES } from '#lib/curriculum/games.js';
import { getGrade, isGradeId } from '#lib/curriculum/index.js';
import type { SubjectId } from '#lib/curriculum/types.js';
import type { GameId } from '#lib/progress/batch.js';
import type { ItemKey } from '#lib/progress/items.js';
import {
  CLOCK_TASK_WORDS,
  CLOCK_TIME_WORDS,
  CLOCK_VARIANT_WORDS,
  DIRECTION_WORDS,
  parseItem,
} from '#lib/progress/parent.js';

export interface ParentNames {
  /** "Kvíz · Unit 1 – Škola", "Pyramidy · Sčítání"; played in another grade: "Kvíz · unit1 · 2. třída". */
  game(game: GameId, variant?: string, grade?: string): string;
  /** The item's main text: "jacket – bunda", "15 − 9", "Ručičkové hodiny". */
  item(key: ItemKey): string;
  /** What is asked: "česky → anglicky", "přečíst čas z hodin · čtvrt a tři čtvrtě". */
  detail(key: ItemKey): string;
  word(id: string): Word | undefined;
  /** The first unit (in content order) a word is in; undefined for a word no unit has now. */
  unit(wordId: string): { id: string; name: string } | undefined;
  /** The right answer, for a wrong one in the history: "jacket", "bunda", "15 − 9 = 6". */
  expected(key: ItemKey): string;
}

const MINUS = '−';

export function parentNames(categories: readonly Category[], shown: string): ParentNames {
  const words = new Map<string, Word>();
  for (const c of categories) for (const w of c.words) if (!words.has(w.id)) words.set(w.id, w);
  const units = new Map(categories.map((c) => [c.id, c.name]));
  const unitOf = new Map<string, { id: string; name: string }>();
  for (const c of categories)
    for (const w of c.words) if (!unitOf.has(w.id)) unitOf.set(w.id, { id: c.id, name: c.name });
  const fact = (a: number, op: '+' | '-', b: number) =>
    `${a} ${op === '-' ? MINUS : '+'} ${b} = ${op === '-' ? a - b : a + b}`;

  function variantName(subject: string, variant: string, other: boolean): string {
    if (subject === 'english')
      return variant === CUSTOM_WORD_SET
        ? 'vlastní výběr'
        : (!other && units.get(variant)) || variant;
    if (variant === 'mixed') return 'Smíšené';
    return KIND_NAMES[variant as keyof typeof KIND_NAMES] || variant;
  }

  return {
    game(game, variant, grade) {
      const [subject, slug] = game.split(':');
      let name: string = game;
      try {
        name = gameDef(subject as SubjectId, slug).name;
      } catch {
        // A game the registry no longer has: its id.
      }
      const other = grade !== undefined && grade !== shown;
      const named = variant ? `${name} · ${variantName(subject, variant, other)}` : name;
      return other && isGradeId(grade) ? `${named} · ${getGrade(grade).name}` : named;
    },
    item(key) {
      const item = parseItem(key);
      if (!item) return key;
      if (item.kind === 'math') return fact(item.a, item.op, item.b);
      if (item.kind === 'clock') return CLOCK_VARIANT_WORDS[item.variant];
      const word = words.get(item.wordId);
      return word ? `${word.en} – ${word.cz}` : item.wordId;
    },
    detail(key) {
      const item = parseItem(key);
      if (!item || item.kind === 'math') return '';
      if (item.kind === 'en') return DIRECTION_WORDS[item.direction];
      return `${CLOCK_TASK_WORDS[item.task]} · ${CLOCK_TIME_WORDS[item.time]}`;
    },
    word: (id) => words.get(id),
    unit: (id) => unitOf.get(id),
    expected(key) {
      const item = parseItem(key);
      if (!item) return key;
      if (item.kind === 'math') return fact(item.a, item.op, item.b);
      if (item.kind === 'clock')
        return `${CLOCK_TASK_WORDS[item.task]} · ${CLOCK_TIME_WORDS[item.time]}`;
      const word = words.get(item.wordId);
      if (!word) return item.wordId;
      return item.direction === 'en-cs' ? word.cz : word.en;
    },
  };
}
