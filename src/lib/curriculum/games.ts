/**
 * The game and subject registry: what each game is called, how its menu card
 * looks and what it needs. Menus render from it; grades (Phase 2) enable
 * games from it. No component or storage imports here.
 */
import type { Word } from '#lib/content/types.js';
import { hasRound } from '#lib/games/english/rounds.js';
import type { IconId } from '#lib/icons/icons.js';
import type { SubjectId } from './types.js';

/** The English games, as they appear in URLs (`/english/<word set>/<game>`). */
export const ENGLISH_GAMES = ['learn', 'pexeso', 'quiz', 'truefalse', 'chain', 'speech'] as const;
export type EnglishGame = (typeof ENGLISH_GAMES)[number];

/** The math sections, as they appear in URLs (`/math/<section>`). */
export const MATH_SECTIONS = ['learn', 'pyramids', 'cauldron', 'train', 'problems'] as const;
export type MathSection = (typeof MATH_SECTIONS)[number];

/** The Prvouka (world around us) games, as they appear in URLs (`/world/<game>`). */
export const WORLD_GAMES = ['clock'] as const;
export type WorldGame = (typeof WORLD_GAMES)[number];

export const ARITHMETIC_KINDS = ['addition', 'subtraction'] as const;
export const PYRAMID_KINDS = ['addition', 'subtraction', 'mixed'] as const;
/** Clock faces of "Kolik je hodin?" (`/world/clock/<kind>`). */
export const CLOCK_KINDS = ['digital', 'analog'] as const;

/** Variant names in the header (mixed pyramids have none, as before). */
export const KIND_NAMES: Record<
  (typeof PYRAMID_KINDS)[number] | (typeof CLOCK_KINDS)[number],
  string
> = {
  addition: 'Sčítání',
  subtraction: 'Odčítání',
  mixed: '',
  digital: 'Digitální hodiny',
  analog: 'Ručičkové hodiny',
};

/** The icon of each variant (menu cards of the variant choice), from the icon set. */
export const KIND_ICONS: Record<
  (typeof ARITHMETIC_KINDS)[number] | (typeof PYRAMID_KINDS)[number] | (typeof CLOCK_KINDS)[number],
  IconId
> = {
  addition: 'math-addition',
  subtraction: 'math-subtraction',
  mixed: 'math-mixed',
  digital: 'clock-digital',
  analog: 'clock-analog',
};

export interface MenuLook {
  name: string;
  /** Its picture in the icon set (src/lib/icons/icons.ts), the same everywhere it shows. */
  icon: IconId;
  /** Card text; may depend on which language the cards show first. */
  description: string | ((ctx: { primaryLanguage: 'cs' | 'en' }) => string);
  /** Spans the whole menu row. */
  wide?: boolean;
  /** Larger, the icon beside the text (only the English Learn card). */
  large?: boolean;
}

export interface GameDef<Slug extends string = string> extends MenuLook {
  subject: SubjectId;
  /** The URL segment, also the menu card's test id (`menu-<slug>`). */
  slug: Slug;
  /**
   * English: the fewest distinct words (no two with the same English or Czech
   * text) the game needs; smaller word sets show the card disabled.
   */
  minWords?: number;
  /** Variants offered in the section menu (pyramids: addition | subtraction | mixed). */
  variants?: readonly string[];
  /** English: ends on the results page with a score (every game but Learn). */
  scored?: boolean;
}

export const ENGLISH_GAME_DEFS: readonly GameDef<EnglishGame>[] = [
  {
    subject: 'english',
    slug: 'learn',
    name: 'Učení',
    icon: 'english-learn',
    description: 'Poslechni si slovíčka česky i anglicky',
    wide: true,
    large: true,
    minWords: 1,
  },
  {
    subject: 'english',
    slug: 'pexeso',
    scored: true,
    name: 'Pexeso',
    icon: 'english-pexeso',
    description: 'Najdi česko-anglické dvojice',
    minWords: 2,
  },
  {
    subject: 'english',
    slug: 'quiz',
    scored: true,
    name: 'Kvíz',
    icon: 'english-quiz',
    description: ({ primaryLanguage }) =>
      primaryLanguage === 'cs' ? 'Vyber správné anglické slovo' : 'Vyber správné české slovo',
    minWords: 2,
  },
  {
    subject: 'english',
    slug: 'truefalse',
    scored: true,
    name: 'Pravda / Lež',
    icon: 'english-truefalse',
    description: 'Sedí překlad k obrázku?',
    minWords: 2,
  },
  {
    subject: 'english',
    slug: 'chain',
    scored: true,
    name: 'Paměťový řetěz',
    icon: 'english-chain',
    description: 'Zapamatuj si pořadí a seřaď',
    minWords: 2,
  },
  {
    subject: 'english',
    slug: 'speech',
    scored: true,
    name: 'Výslovnost',
    icon: 'english-speech',
    description: 'Řekni anglické slovíčko nahlas',
    minWords: 1,
  },
];

export const MATH_GAME_DEFS: readonly GameDef<MathSection>[] = [
  {
    subject: 'math',
    slug: 'learn',
    name: 'Učení',
    icon: 'math-learn',
    description: 'Sčítání a odčítání s obrázky',
    variants: ARITHMETIC_KINDS,
  },
  {
    subject: 'math',
    slug: 'pyramids',
    name: 'Pyramidy',
    icon: 'math-pyramids',
    description: 'Sčítání a odčítání',
    variants: PYRAMID_KINDS,
  },
  {
    subject: 'math',
    slug: 'cauldron',
    name: 'Čarodějův kotlík',
    icon: 'math-cauldron',
    description: 'Uvař lektvar podle receptu',
  },
  {
    subject: 'math',
    slug: 'train',
    name: 'Vlak',
    icon: 'math-train',
    description: 'Odčítej s vagóny',
  },
  {
    subject: 'math',
    slug: 'problems',
    name: 'Příklady',
    icon: 'math-problems',
    description: 'Sčítej a odčítej z hlavy',
  },
];

export const WORLD_GAME_DEFS: readonly GameDef<WorldGame>[] = [
  {
    subject: 'world',
    slug: 'clock',
    name: 'Kolik je hodin?',
    icon: 'world-clock',
    description: 'Nastav hodiny a přečti čas',
    variants: CLOCK_KINDS,
  },
];

export interface SubjectDef extends MenuLook {
  id: SubjectId;
}

export const SUBJECTS: readonly SubjectDef[] = [
  { id: 'english', name: 'Angličtina', icon: 'subject-english', description: 'Slovíčka' },
  { id: 'math', name: 'Matematika', icon: 'subject-math', description: 'Počítání' },
  { id: 'world', name: 'Prvouka', icon: 'subject-world', description: 'Svět kolem nás' },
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

/** A subject's registry entry (name and icon of its header and hub card). */
export const subjectDef = (id: SubjectId): SubjectDef => SUBJECTS.find((s) => s.id === id)!;

/** A game's registry entry. */
export function gameDef(subject: SubjectId, slug: string): GameDef {
  const defs: readonly GameDef[] =
    subject === 'english'
      ? ENGLISH_GAME_DEFS
      : subject === 'math'
        ? MATH_GAME_DEFS
        : WORLD_GAME_DEFS;
  const game = defs.find((g) => g.slug === slug);
  if (!game) throw new Error(`No ${subject} game ${slug}`);
  return game;
}
