/**
 * The day's challenges on "Můj pokrok" (A17, F6): the grade's three of the
 * child's local day (`dailyChallenges`), how far each is from the day's
 * finished games of the grade in the progress shown (games not sent yet
 * included), and which are paid (the wallet's day, `challengeKey`). No
 * request: the API pays a finished one with the results batch that
 * finishes it.
 */
import { plural } from '#lib/czech.js';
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
import type { ResolvedPathname } from '$app/types';
import { routes, type Grade } from '#lib/routes.js';
import { account } from './account.svelte.js';

export interface ShownChallenge {
  id: string;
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
    return {
      id: challenge.id,
      text: challengeText(challenge),
      count,
      target: challenge.target,
      done: paid.includes(challengeKey(grade, challenge.id)) || count >= challenge.target,
      pays: EARN.challenge,
      href: challengeHref(grade, challenge),
    };
  });
}
