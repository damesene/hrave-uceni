/**
 * The game and subject registry: what each game is called, how its menu card
 * looks and what it needs. Menus render from it; grades (Phase 2) enable
 * games from it. No component or storage imports here.
 */
import type { Word } from '#lib/content/types.js';
import { hasRound } from '#lib/games/english/rounds.js';
import type { EnglishSettings, MathSettings } from './settings.js';
import type { SubjectId } from './types.js';

/** The English games, as they appear in URLs (`/english/<word set>/<game>`). */
export const ENGLISH_GAMES = ['learn', 'pexeso', 'quiz', 'truefalse', 'chain', 'speech'] as const;
export type EnglishGame = (typeof ENGLISH_GAMES)[number];

/** The math sections, as they appear in URLs (`/math/<section>`). */
export const MATH_SECTIONS = ['learn', 'pyramids', 'cauldron', 'train'] as const;
export type MathSection = (typeof MATH_SECTIONS)[number];

export const ARITHMETIC_KINDS = ['addition', 'subtraction'] as const;
export const PYRAMID_KINDS = ['addition', 'subtraction', 'mixed'] as const;

/** Variant names in the header (mixed pyramids have none, as before). */
export const KIND_NAMES: Record<(typeof PYRAMID_KINDS)[number], string> = {
  addition: 'Sčítací',
  subtraction: 'Odčítací',
  mixed: '',
};

export interface MenuLook {
  name: string;
  icon: string;
  /** Card text; may depend on which language the cards show first. */
  description: string | ((ctx: { primaryLanguage: 'cs' | 'en' }) => string);
  /** A filled card's background (white text); a plain card when left out. */
  fill?: string;
  /** Icon colour on a plain card. */
  iconColor?: string;
  /** Spans the whole menu row. */
  wide?: boolean;
  /** A larger name, icon gap and padding (the English Learn card). */
  large?: boolean;
}

export interface GameDef<
  Slug extends string = string,
  Setting extends string = string,
> extends MenuLook {
  subject: SubjectId;
  /** The URL segment, also the menu card's test id (`menu-<slug>`). */
  slug: Slug;
  /** Subject setting ids the game reads. */
  settings: readonly Setting[];
  /**
   * English: the fewest distinct words (no two with the same English or Czech
   * text) the game needs; smaller word sets show the card disabled.
   */
  minWords?: number;
  /** Variants offered in the section menu (pyramids: addition | subtraction | mixed). */
  variants?: readonly string[];
}

export const ENGLISH_GAME_DEFS: readonly GameDef<EnglishGame, keyof EnglishSettings & string>[] = [
  {
    subject: 'english',
    slug: 'learn',
    name: 'Učení',
    icon: '📖',
    description: 'Poslechni si slovíčka česky i anglicky',
    wide: true,
    large: true,
    settings: [],
    minWords: 1,
  },
  {
    subject: 'english',
    slug: 'pexeso',
    name: 'Pexeso',
    icon: '🃏',
    description: 'Najdi česko-anglické dvojice',
    fill: 'linear-gradient(135deg, #5ba8a0, #7cbfb8)',
    settings: ['max-pexeso'],
    minWords: 2,
  },
  {
    subject: 'english',
    slug: 'quiz',
    name: 'Kvíz',
    icon: '🎯',
    description: ({ primaryLanguage }) =>
      primaryLanguage === 'cs' ? 'Vyber správné anglické slovo' : 'Vyber správné české slovo',
    fill: 'linear-gradient(135deg, #d4726b, #e09a95)',
    settings: ['max-game'],
    minWords: 2,
  },
  {
    subject: 'english',
    slug: 'truefalse',
    name: 'Pravda / Lež',
    icon: '✅❌',
    description: 'Sedí překlad k obrázku?',
    fill: 'linear-gradient(135deg, #8b7bbf, #a89ad4)',
    settings: ['max-game'],
    minWords: 2,
  },
  {
    subject: 'english',
    slug: 'chain',
    name: 'Paměťový řetěz',
    icon: '🔗',
    description: 'Zapamatuj si pořadí a seřaď',
    fill: 'linear-gradient(135deg, #6a96cc, #8fb3db)',
    settings: ['max-chain'],
    minWords: 2,
  },
  {
    subject: 'english',
    slug: 'speech',
    name: 'Vyslovnost',
    icon: '🎤',
    description: 'Řekni anglické slovíčko nahlas',
    fill: 'linear-gradient(135deg, #5ba88a, #7fbfa6)',
    settings: ['max-game'],
    minWords: 1,
  },
];

export const MATH_GAME_DEFS: readonly GameDef<MathSection, keyof MathSettings & string>[] = [
  {
    subject: 'math',
    slug: 'learn',
    name: 'Učení',
    icon: '📖',
    description: 'Sčítání a odčítání s obrázky',
    wide: true,
    settings: ['learn-max', 'learn-count'],
    variants: ARITHMETIC_KINDS,
  },
  {
    subject: 'math',
    slug: 'pyramids',
    name: 'Pyramidy',
    icon: '▲',
    description: 'Sčítání a odčítání',
    iconColor: '#22c55e',
    settings: ['pyramid-max', 'pyramid-difficulty', 'pyramid-no-duplicates'],
    variants: PYRAMID_KINDS,
  },
  {
    subject: 'math',
    slug: 'cauldron',
    name: 'Čarodějův kotlík',
    icon: '🧙',
    description: 'Uvař lektvar podle receptu',
    iconColor: '#a78bfa',
    settings: ['cauldron-max', 'cauldron-count', 'cauldron-ings'],
  },
  {
    subject: 'math',
    slug: 'train',
    name: 'Vlak',
    icon: '🚂',
    description: 'Odčítej s vagóny',
    iconColor: '#60a5fa',
    settings: ['train-min', 'train-max', 'train-count'],
  },
];

export interface SubjectDef extends MenuLook {
  id: SubjectId;
}

export const SUBJECTS: readonly SubjectDef[] = [
  { id: 'english', name: 'Angličtina', icon: '🌎', description: 'Slovíčka' },
  { id: 'math', name: 'Matematika', icon: '🔢', description: 'Počítání' },
];

/** The card text for the current primary language. */
export function describe(look: MenuLook, primaryLanguage: 'cs' | 'en'): string {
  return typeof look.description === 'function'
    ? look.description({ primaryLanguage })
    : look.description;
}

/** How many distinct words a game needs (its `minWords`, else 1). */
export const wordsNeeded = (game: Pick<GameDef, 'minWords'>): number => game.minWords ?? 1;

/** True when the words can fill the game: the menu enables it and its URL does not bounce. */
export const isPlayable = (game: Pick<GameDef, 'minWords'>, words: readonly Word[]): boolean =>
  hasRound(words, wordsNeeded(game));

/** The header title of a subject, e.g. "🌎 Angličtina". */
export function subjectTitle(id: SubjectId): string {
  const subject = SUBJECTS.find((s) => s.id === id)!;
  return `${subject.icon} ${subject.name}`;
}
