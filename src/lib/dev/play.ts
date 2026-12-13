/**
 * Games "as if played" for the dev account's stages and "+1 hra": batch
 * games of the grade's real games, words and variants, in the shape the
 * recorder sends (`gameRecorder`), so the API stores them through the same
 * code as real play. Each item has a fixed knack (a seeded hash of its key):
 * most are answered right 19 times in 20 and reach "umím" after a few
 * games, about one in six stays hard ("nejde mi").
 *
 * A new game id needs its maker in `MAKERS` (type-checked: one per `GameId`).
 */
import type { Category } from '#lib/content/types.js';
import type { GradeId } from '#lib/curriculum/grades.js';
import { gradeGames, gradeSubjects, gradeVariants } from '#lib/curriculum/index.js';
import { deviceOffset } from '#lib/economy/days.js';
import {
  GAME_IDS,
  randomId,
  type BatchAnswer,
  type BatchGame,
  type BatchResult,
  type GameId,
} from '#lib/progress/batch.js';
import {
  CLOCK_TASKS,
  clockItem,
  englishItem,
  mathItem,
  type ClockVariant,
  type EnglishDirection,
  type ItemKey,
} from '#lib/progress/items.js';

/** A random number in [0, 1). */
export type Rng = () => number;

/** A seeded random (mulberry32): the same seed, the same stage. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function hash(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** About one item in six is hard for the dev child. */
export const isHard = (item: ItemKey): boolean => hash(item) % 6 === 0;

/** Whether the dev child answers `item` right this time. */
const answersRight = (item: ItemKey, rng: Rng): boolean => rng() < (isHard(item) ? 0.3 : 0.95);

const pick = <T>(list: readonly T[], rng: Rng): T => list[Math.floor(rng() * list.length)];

function shuffled<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** What a stage plays with: the grade, its words and how far the child got. */
export interface PlayWorld {
  grade: GradeId;
  categories: readonly Category[];
  /** English units reached (the first ones; at least 1). */
  units: number;
  /** The largest number in math (grade 1: 20, grade 2: 100). */
  mathReach: number;
  /** Days played so far: the numbers grow with them. */
  days: number;
}

/** One game the grade has, with a variant (an English unit, a math kind, a clock). */
export interface GameSpec {
  game: GameId;
  variant?: string;
}

/** Every game and variant the grade offers, English over the units reached. */
export function gameSpecs(world: PlayWorld): GameSpec[] {
  const units = world.categories.slice(0, Math.max(1, world.units)).map((c) => c.id);
  return gradeSubjects(world.grade).flatMap((subject) =>
    gradeGames(world.grade, subject.id).flatMap((g): GameSpec[] => {
      const game = `${subject.id}:${g.slug}` as GameId;
      if (!GAME_IDS.includes(game)) return [];
      if (subject.id === 'english') return units.map((variant) => ({ game, variant }));
      const variants = gradeVariants(world.grade, subject.id, g.slug);
      return variants.length ? variants.map((variant) => ({ game, variant })) : [{ game }];
    }),
  );
}

interface Played {
  answers?: { item: ItemKey; right: boolean; given?: string }[];
  practised?: ItemKey[];
  result: BatchResult | null;
}

type Maker = (world: PlayWorld, variant: string | undefined, rng: Rng) => Played;

function unitWords(world: PlayWorld, variant: string | undefined, rng: Rng, count: number) {
  const unit = world.categories.find((c) => c.id === variant) ?? world.categories[0];
  return shuffled(unit?.words ?? [], rng).slice(0, count);
}

function judged(items: readonly ItemKey[], rng: Rng): Played {
  const answers = items.map((item) => ({ item, right: answersRight(item, rng) }));
  const correct = answers.filter((a) => a.right).length;
  return { answers, result: { correct, total: answers.length, mode: 'score' } };
}

const english =
  (direction: EnglishDirection, count: number): Maker =>
  (world, variant, rng) =>
    judged(
      unitWords(world, variant, rng, count).map((w) => englishItem(w.id, direction)),
      rng,
    );

/** Mostly small facts, growing with the days played (so they repeat and get known), some to the grade's reach. */
function fact(op: '+' | '-', world: PlayWorld, rng: Rng): ItemKey {
  const max = Math.min(
    world.mathReach,
    rng() < 0.85 ? 4 + Math.floor(world.days / 2) : world.mathReach,
  );
  const a = Math.floor(rng() * (max + 1));
  const b = Math.floor(rng() * (max - a + 1));
  return op === '+' ? mathItem(a, '+', b) : mathItem(a + b, '-', b);
}

const math =
  (count: number, ops: (variant: string | undefined, rng: Rng) => '+' | '-'): Maker =>
  (world, variant, rng) =>
    judged(
      Array.from({ length: count }, () => fact(ops(variant, rng), world, rng)),
      rng,
    );

const byVariant = (variant: string | undefined, rng: Rng): '+' | '-' =>
  variant === 'addition' ? '+' : variant === 'subtraction' ? '-' : rng() < 0.5 ? '+' : '-';

const MINUTES = [0, 0, 30, 30, 15, 45, 5, 10, 20, 25, 35, 40, 50, 55];

const MAKERS: Record<GameId, Maker> = {
  'english:learn': (world, variant, rng) => ({
    practised: unitWords(world, variant, rng, 10).map((w) => englishItem(w.id, 'cs-en')),
    result: null,
  }),
  'english:pexeso': (world, variant, rng) => {
    const words = unitWords(world, variant, rng, 6);
    return {
      practised: words.map((w) => englishItem(w.id, 'cs-en')),
      result: {
        correct: words.length,
        total: words.length,
        mode: 'pexeso',
        time: 25 * words.length,
      },
    };
  },
  'english:quiz': english('cs-en', 10),
  // Czech as the primary language (the default): every judged game but Speech asks cs-en.
  'english:truefalse': english('cs-en', 10),
  'english:chain': (world, variant, rng) => {
    const played = english('cs-en', 3)(world, variant, rng);
    const r = played.result!;
    return {
      ...played,
      result: { ...r, mode: 'chain', ...(r.correct === r.total ? { time: 8 * r.total } : {}) },
    };
  },
  'english:speech': english('say', 8),
  'math:learn': math(10, byVariant),
  'math:pyramids': math(6, byVariant),
  'math:cauldron': math(5, () => '-'),
  'math:train': math(8, () => '-'),
  'math:problems': math(10, (_, rng) => byVariant(undefined, rng)),
  'world:clock': (_world, variant, rng) =>
    judged(
      Array.from({ length: 8 }, () =>
        clockItem(
          (variant ?? 'digital') as ClockVariant,
          pick(CLOCK_TASKS, rng),
          pick(MINUTES, rng),
        ),
      ),
      rng,
    ),
};

/** One finished game of `spec` started at `started` (ms), as the recorder sends it. */
export function playGame(world: PlayWorld, spec: GameSpec, started: number, rng: Rng): BatchGame {
  const played = MAKERS[spec.game](world, spec.variant, rng);
  const startedIso = new Date(started).toISOString();
  const answers: BatchAnswer[] = (played.answers ?? []).map((a, i) => ({
    item: a.item,
    right: a.right,
    at: new Date(started + (i + 1) * 8000).toISOString(),
  }));
  const game: BatchGame = {
    id: randomId(),
    game: spec.game,
    grade: world.grade,
    started: startedIso,
    finished: true,
    seconds: Math.max(30, answers.length * 8 + 10),
    answers,
    practised: played.practised ?? [],
    tz: deviceOffset(new Date(started)),
  };
  if (spec.variant !== undefined) game.variant = spec.variant;
  if (played.result) game.result = played.result;
  return game;
}
