/**
 * The day's challenges on "Můj pokrok" (A17, F6): the grade's three of the
 * child's local day (`dailyChallenges`), how far each is from the day's
 * finished games of the grade in the progress shown (games not sent yet
 * included), and which are paid (the wallet's day, `challengeKey`). No
 * request: the API pays a finished one with the results batch that
 * finishes it.
 */
import { plural, pluralForm, type PluralForms } from '#lib/czech.js';
import { gameDef } from '#lib/curriculum/games.js';
import type { SubjectId } from '#lib/curriculum/types.js';
import {
  challengeCount,
  challengeKey,
  dailyChallenges,
  dayGames,
  type Challenge,
} from '#lib/economy/challenges.js';
import { deviceOffset, localDayAt } from '#lib/economy/days.js';
import { EARN } from '#lib/economy/numbers.js';
import type { MathSection } from '#lib/curriculum/games.js';
import type { IconId } from '#lib/icons/icons.js';
import type { ResolvedPathname } from '$app/types';
import { routes, type Grade } from '#lib/routes.js';
import { account } from './account.svelte.js';

export interface ShownChallenge {
  id: string;
  kind: Challenge['kind'];
  /** `play`: the game's name ("Pyramidy"), for the owl's suggestion. */
  game?: string;
  /** Its stamp on "Můj pokrok": two words at most ("Pyramidy", "3 hry") and a picture. */
  stamp: ChallengeStamp;
  /** In the child's words ("Dohraj 3 hry"). */
  text: string;
  count: number;
  target: number;
  done: boolean;
  /** Acorns it brings (`EARN.challenge`). */
  pays: number;
  /** Where to play it: its game (an English game: the English menu, to pick a unit), or the grade's subjects. */
  href: ResolvedPathname;
}

/** A challenge's link: its game's menu, or the grade's subjects for the others. */
export function challengeHref(grade: Grade, challenge: Challenge): ResolvedPathname {
  if (challenge.kind !== 'play' || !challenge.game) return routes.gradeHome(grade);
  const [subject, slug] = challenge.game.split(':') as [SubjectId, string];
  if (subject === 'math') return routes.math.section(grade, slug as MathSection);
  if (subject === 'world')
    return routes.world.section(grade, slug as Parameters<typeof routes.world.section>[1]);
  return routes.english.home(grade);
}

const SUBJECT_WORDS: Record<SubjectId, string> = {
  english: 'angličtina',
  math: 'matematika',
  world: 'prvouka',
};

/** What a challenge asks, in the child's words; never a gendered verb. */
export function challengeText(challenge: Challenge): string {
  switch (challenge.kind) {
    case 'play': {
      const [subject, slug] = (challenge.game ?? '').split(':') as [SubjectId, string];
      const name = gameDef(subject, slug).name;
      // Two games are called Učení: say which.
      return slug === 'learn'
        ? `Zahraj si „${name}“ (${SUBJECT_WORDS[subject]})`
        : `Zahraj si „${name}“`;
    }
    case 'games':
      return `Dohraj ${plural(challenge.target, ['hru', 'hry', 'her'])}`;
    case 'right':
      return `Odpověz správně na ${plural(challenge.target, ['otázku', 'otázky', 'otázek'])}`;
    case 'gold':
      return 'Získej ve hře 3 hvězdy';
    case 'variety':
      return `Zahraj si ${plural(challenge.target, ['hru', 'různé hry', 'různých her'])}`;
  }
}

/** A challenge's stamp: a short label and its game's icon, or an emoji for its kind. */
export interface ChallengeStamp {
  label: string;
  icon?: IconId;
  emoji?: string;
}

/** "3 hry" with a space that never breaks. */
const tight = (n: number, forms: PluralForms) => `${n}\u00a0${pluralForm(n, forms)}`;

const STAMP_EMOJI = { games: '🎲', right: '💡', gold: '⭐', variety: '🌈' } as const;

/** The stamp of a challenge (owner, 2026-12-14: a picture and two words, no sentence). */
export function challengeStamp(challenge: Challenge): ChallengeStamp {
  switch (challenge.kind) {
    case 'play': {
      const [subject, slug] = (challenge.game ?? '').split(':') as [SubjectId, string];
      const game = gameDef(subject, slug);
      return { label: game.name, icon: game.icon };
    }
    case 'games':
      return { label: tight(challenge.target, ['hra', 'hry', 'her']), emoji: STAMP_EMOJI.games };
    case 'right':
      return { label: `${challenge.target}\u00a0správně`, emoji: STAMP_EMOJI.right };
    case 'gold':
      return { label: '3\u00a0hvězdy', emoji: STAMP_EMOJI.gold };
    case 'variety':
      return {
        label: tight(challenge.target, ['hra', 'různé hry', 'různých her']),
        emoji: STAMP_EMOJI.variety,
      };
  }
}

/** Today's challenges in `grade`, or null logged out. */
export function todayChallenges(grade: Grade, now = Date.now()): ShownChallenge[] | null {
  const profile = account.profile;
  const progress = account.shown;
  const wallet = account.wallet;
  if (!profile || !progress || !wallet) return null;
  const day = localDayAt(now, deviceOffset(new Date(now)));
  const games = dayGames(progress.recent, day, grade);
  const paid = wallet.days[day]?.c ?? [];
  return dailyChallenges(day, profile.login, grade).map((challenge) => {
    const count = challengeCount(challenge, games);
    const [subject, slug] = (challenge.game ?? '').split(':') as [SubjectId, string];
    return {
      id: challenge.id,
      kind: challenge.kind,
      game: challenge.kind === 'play' && challenge.game ? gameDef(subject, slug).name : undefined,
      stamp: challengeStamp(challenge),
      text: challengeText(challenge),
      count,
      target: challenge.target,
      done: paid.includes(challengeKey(grade, challenge.id)) || count >= challenge.target,
      pays: EARN.challenge,
      href: challengeHref(grade, challenge),
    };
  });
}
