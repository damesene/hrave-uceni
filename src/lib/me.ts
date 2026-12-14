/**
 * "Můj pokrok" (owner, 2026-12-14): what the owl suggests now, as one line in
 * her speech bubble and one big button. Pure: the page passes what the
 * account shows (today's challenges, what waits to be practised, "Něco
 * nového"), so the choice is unit-tested and makes no request.
 *
 * The order: today's "play this game" challenge not done yet; else practice
 * waiting; else, with every stamp of the day done, praise and the way to the
 * owl's world; else something new; else the next stamp; else the world.
 */
import type { ResolvedPathname } from '$app/types';
import { pluralForm, type PluralForms } from './czech.js';
import type { IconId } from './icons/icons.js';
import type { ProgressSubject } from './progress/summary.js';

export interface SuggestChallenge {
  kind: string;
  done: boolean;
  /** `play`: the game's name. */
  game?: string;
  text: string;
  pays: number;
  href: ResolvedPathname;
}

export interface SuggestInput {
  /** Today's challenges; null before the wallet is known. */
  challenges: readonly SuggestChallenge[] | null;
  /** What waits to be practised in the subject the button leads to. */
  practice: { subject: ProgressSubject; count: number; href: ResolvedPathname } | null;
  /** "Něco nového". */
  fresh: { name: string; href: ResolvedPathname; icon?: IconId; emoji?: string } | null;
  /** The owl's world. */
  world: ResolvedPathname;
}

export type SuggestKind = 'challenge' | 'practice' | 'praise' | 'new' | 'stamp' | 'world';

export interface Suggestion {
  kind: SuggestKind;
  /** The owl's line. */
  line: string;
  /** The button's words, its picture (an icon or an emoji) and what it pays. */
  button: string;
  icon?: IconId;
  emoji?: string;
  pays?: number;
  href: ResolvedPathname;
}

/** The things waiting, in the accusative ("Procvičíme 2 slovíčka?"). */
const WAITING: Record<ProgressSubject, PluralForms> = {
  english: ['slovíčko', 'slovíčka', 'slovíček'],
  math: ['příklad', 'příklady', 'příkladů'],
  world: ['úlohu', 'úlohy', 'úloh'],
};

/** A number and its noun that never part at a line's end. */
const count = (n: number, forms: PluralForms) => `${n}\u00a0${pluralForm(n, forms)}`;

/** The owl's one suggestion. */
export function chooseSuggestion(input: SuggestInput): Suggestion {
  const { challenges, practice, fresh, world } = input;
  const play = challenges?.find((c) => c.kind === 'play' && !c.done && c.game);
  if (play)
    return {
      kind: 'challenge',
      line: `Zahraj si „${play.game}“ a dostaneš razítko!`,
      button: `Hrát ${play.game}`,
      emoji: '▶️',
      pays: play.pays,
      href: play.href,
    };
  if (practice && practice.count > 0)
    return {
      kind: 'practice',
      line: `Procvičíme ${count(practice.count, WAITING[practice.subject])}?`,
      button: 'Procvičit',
      emoji: '🎯',
      href: practice.href,
    };
  const allDone = !!challenges && challenges.length > 0 && challenges.every((c) => c.done);
  if (allDone)
    return {
      kind: 'praise',
      line: 'Dneska máš všechna razítka! 🎉',
      button: 'Jít k sově',
      emoji: '🌳',
      href: world,
    };
  if (fresh)
    return {
      kind: 'new',
      line: 'Zkusíme něco nového?',
      button: fresh.name,
      icon: fresh.icon,
      emoji: fresh.icon ? undefined : (fresh.emoji ?? '✨'),
      href: fresh.href,
    };
  const next = challenges?.find((c) => !c.done);
  if (next)
    return {
      kind: 'stamp',
      line: `Ještě jedno razítko? ${next.text}!`,
      button: 'Hrát',
      emoji: '▶️',
      pays: next.pays,
      href: next.href,
    };
  return {
    kind: 'world',
    line: 'Pojď se podívat, co je u mě nového!',
    button: 'Jít k sově',
    emoji: '🌳',
    href: world,
  };
}

/** The subject whose practice the button leads to: the one with the most waiting (ties: the grade's order). */
export function practiceFirst<T extends { count: number }>(waiting: readonly T[]): T | null {
  let best: T | null = null;
  for (const w of waiting) if (!best || w.count > best.count) best = w;
  return best;
}
