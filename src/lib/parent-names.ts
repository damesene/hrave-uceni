/**
 * Names in the parent view (F3): games, their variants and items in Czech
 * words, from the registry and the grade's English words (loaded with the
 * page from the static content, no API request).
 */
import type { Category, Word } from '#lib/content/types.js';
import { CUSTOM_WORD_SET } from '#lib/content/types.js';
import { gameDef, KIND_NAMES } from '#lib/curriculum/games.js';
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
  /** "Kvíz · Unit 1 – Škola", "Pyramidy · Sčítání". */
  game(game: GameId, variant?: string): string;
  /** The item's main text: "jacket – bunda", "15 − 9", "Ručičkové hodiny". */
  item(key: ItemKey): string;
  /** What is asked: "česky → anglicky", "přečíst čas z hodin · čtvrt a tři čtvrtě". */
  detail(key: ItemKey): string;
  word(id: string): Word | undefined;
}

const MINUS = '−';

export function parentNames(categories: readonly Category[]): ParentNames {
  const words = new Map<string, Word>();
  for (const c of categories) for (const w of c.words) if (!words.has(w.id)) words.set(w.id, w);
  const units = new Map(categories.map((c) => [c.id, c.name]));

  function variantName(subject: string, variant: string): string {
    if (subject === 'english')
      return variant === CUSTOM_WORD_SET ? 'vlastní výběr' : (units.get(variant) ?? variant);
    if (variant === 'mixed') return 'Smíšené';
    return KIND_NAMES[variant as keyof typeof KIND_NAMES] || variant;
  }

  return {
    game(game, variant) {
      const [subject, slug] = game.split(':');
      let name: string = game;
      try {
        name = gameDef(subject as SubjectId, slug).name;
      } catch {
        // A game the registry no longer has: its id.
      }
      return variant ? `${name} · ${variantName(subject, variant)}` : name;
    },
    item(key) {
      const item = parseItem(key);
      if (!item) return key;
      if (item.kind === 'math')
        return `${item.a} ${item.op === '-' ? MINUS : '+'} ${item.b} = ${item.op === '-' ? item.a - item.b : item.a + item.b}`;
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
  };
}
