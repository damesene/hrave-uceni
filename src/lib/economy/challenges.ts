/**
 * Daily challenges (A17, F6): three a day in each grade, optional, never a
 * streak; a finished one pays `EARN.challenge` (at most `CHALLENGES_PER_DAY`
 * a day in a grade). The day's three come from the date, the login and the
 * grade only, so they stay the same all day while the child plays and the
 * API picks the same ones when it pays (it cannot know how the progress
 * looked at the start of the day). Whether one is done is counted from the
 * day's finished games of that grade in progress.json's `recent` (`f`, `r`,
 * `s`, `z`, `gr`), which the browser and the API both have. A grade's
 * challenges are paid under their own key (`challengeKey`), so the same
 * challenge in another grade is another. Pure, relative imports only.
 */
import type { GameId } from '../progress/batch.js';
import type { RecentGame } from '../progress/files.js';
import { localDayAt } from './days.js';
import { CHALLENGE_TARGETS, CHALLENGES_PER_DAY } from './numbers.js';

export type ChallengeKind = 'play' | 'games' | 'right' | 'gold' | 'variety';

export interface Challenge {
  /** Unique in its day: the kind, and the game for `play` (`play:math:train`). */
  id: string;
  kind: ChallengeKind;
  /** How many make it done ("2 z 3 her"). */
  target: number;
  /** `play`: the game to play. */
  game?: GameId;
}

/**
 * The games a `play` challenge may name, per grade: the grade's games
 * (src/lib/curriculum/grades.ts, kept equal by challenges.test.ts) without
 * Speech, which needs a microphone. A copy, as the API cannot import the
 * curriculum (it reaches components).
 */
export const CHALLENGE_GAMES: Readonly<Record<string, readonly GameId[]>> = {
  '1': [
    'english:learn',
    'english:pexeso',
    'english:quiz',
    'english:truefalse',
    'english:chain',
    'math:learn',
    'math:pyramids',
    'math:cauldron',
    'math:train',
  ],
  '2': [
    'english:learn',
    'english:pexeso',
    'english:quiz',
    'english:truefalse',
    'english:chain',
    'math:pyramids',
    'math:cauldron',
    'math:problems',
    'world:clock',
  ],
};

/** FNV-1a: a stable number from a text. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A seeded random in [0, 1) (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const OTHER_KINDS: readonly Exclude<ChallengeKind, 'play'>[] = [
  'games',
  'right',
  'gold',
  'variety',
];

/**
 * The day's challenges: a game to play (when the grade has games), then
 * others from `OTHER_KINDS`, all different, the same for the same day, login
 * and grade.
 */
export function dailyChallenges(day: string, login: string, grade: string): Challenge[] {
  const random = seeded(hash(`${day}|${login}|${grade}`));
  const list: Challenge[] = [];
  const games = CHALLENGE_GAMES[grade] ?? [];
  if (games.length) {
    const game = games[Math.floor(random() * games.length)];
    list.push({ id: `play:${game}`, kind: 'play', target: 1, game });
  }
  const others = [...OTHER_KINDS];
  // Fisher-Yates with the day's random.
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  for (const kind of others) {
    if (list.length >= CHALLENGES_PER_DAY) break;
    const target = kind === 'gold' ? 1 : CHALLENGE_TARGETS[kind as keyof typeof CHALLENGE_TARGETS];
    list.push({ id: kind, kind, target });
  }
  return list;
}

/** A finished game of the day, as a challenge counts it. */
export interface DayGame {
  g: GameId;
  /** Right answers. */
  r: number;
  /** Stars of its result, when it has one. */
  s?: number;
}

/** The key a grade's challenge is paid under (the wallet's day, the ledger): `2:games`. */
export const challengeKey = (grade: string, id: string): string => `${grade}:${id}`;

/** How many of a grade's challenges a day's paid keys hold. */
export const paidIn = (paid: readonly string[], grade: string): number =>
  paid.filter((key) => key.startsWith(`${grade}:`)).length;

/** The finished games of `grade` on the child's local `day` in `recent` (each in its own zone). */
export function dayGames(
  recent: readonly RecentGame[] | undefined,
  day: string,
  grade: string,
): DayGame[] {
  const out: DayGame[] = [];
  /** A mixed watering round (`rd`) is one game: its parts add their right answers to it. */
  const rounds = new Map<string, DayGame>();
  for (const g of recent ?? []) {
    if (g.f !== 1 || g.gr !== grade || localDayAt(g.at, g.z ?? 0) !== day) continue;
    const same = g.rd !== undefined ? rounds.get(g.rd) : undefined;
    if (same) {
      same.r += g.r ?? 0;
      continue;
    }
    const game: DayGame = { g: g.g, r: g.r ?? 0, ...(g.s === undefined ? {} : { s: g.s }) };
    if (g.rd !== undefined) rounds.set(g.rd, game);
    out.push(game);
  }
  return out;
}

/** How far a challenge is (0 to its target). */
export function challengeCount(challenge: Challenge, games: readonly DayGame[]): number {
  let count = 0;
  switch (challenge.kind) {
    case 'play':
      count = games.some((g) => g.g === challenge.game) ? 1 : 0;
      break;
    case 'games':
      count = games.length;
      break;
    case 'right':
      count = games.reduce((n, g) => n + g.r, 0);
      break;
    case 'gold':
      count = games.some((g) => g.s === 3) ? 1 : 0;
      break;
    case 'variety':
      count = new Set(games.map((g) => g.g)).size;
      break;
  }
  return Math.min(count, challenge.target);
}

export const challengeDone = (challenge: Challenge, games: readonly DayGame[]): boolean =>
  challengeCount(challenge, games) >= challenge.target;
