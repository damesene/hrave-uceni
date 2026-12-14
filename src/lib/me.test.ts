import type { ResolvedPathname } from '$app/types';
import { describe, expect, it } from 'vitest';
import { chooseSuggestion, practiceFirst, type SuggestChallenge } from './me.js';

const path = (p: string) => p as ResolvedPathname;

const challenge = (kind: string, done: boolean, over: Partial<SuggestChallenge> = {}) => ({
  kind,
  done,
  text: kind === 'games' ? 'Dohraj 3 hry' : 'Zahraj si „Pyramidy“',
  pays: 2,
  href: path(`/1/${kind}`),
  ...(kind === 'play' ? { game: 'Pyramidy' } : {}),
  ...over,
});
const WORLD = path('/1/me/garden');
const PRACTICE = { subject: 'english' as const, count: 2, href: path('/1/english/practice') };
const FRESH = {
  name: 'Pexeso',
  href: path('/1/english/unit1/pexeso'),
  icon: 'english-pexeso' as const,
};

describe("the owl's suggestion on Můj pokrok (owner, 2026-12-14)", () => {
  it("today's game first, with what its stamp pays", () => {
    const s = chooseSuggestion({
      challenges: [challenge('play', false), challenge('games', false)],
      practice: PRACTICE,
      fresh: FRESH,
      world: WORLD,
    });
    expect(s).toMatchObject({
      kind: 'challenge',
      button: 'Hrát Pyramidy',
      pays: 2,
      href: '/1/play',
      line: 'Zahraj si „Pyramidy“ a dostaneš razítko!',
    });
  });

  it('then practice, counted in words', () => {
    const s = chooseSuggestion({
      challenges: [challenge('play', true), challenge('games', false)],
      practice: PRACTICE,
      fresh: FRESH,
      world: WORLD,
    });
    expect(s).toMatchObject({
      kind: 'practice',
      button: 'Procvičit',
      line: 'Procvičíme 2 slovíčka?',
    });
    expect(
      chooseSuggestion({
        challenges: null,
        practice: { subject: 'world', count: 1, href: path('/2/world/practice') },
        fresh: null,
        world: WORLD,
      }).line,
    ).toBe('Procvičíme 1 úlohu?');
  });

  it('every stamp done: praise and the way to the owl', () => {
    const s = chooseSuggestion({
      challenges: [challenge('play', true), challenge('games', true)],
      practice: null,
      fresh: FRESH,
      world: WORLD,
    });
    expect(s).toMatchObject({ kind: 'praise', href: WORLD, button: 'Jít k sově' });
    expect(s.line).toBe('Dneska máš všechna razítka! 🎉');
  });

  it('then something new, then the next stamp, then the world', () => {
    const open = [challenge('play', true), challenge('games', false)];
    expect(
      chooseSuggestion({ challenges: open, practice: null, fresh: FRESH, world: WORLD }),
    ).toMatchObject({ kind: 'new', button: 'Pexeso', icon: 'english-pexeso', href: FRESH.href });
    expect(
      chooseSuggestion({ challenges: open, practice: null, fresh: null, world: WORLD }),
    ).toMatchObject({
      kind: 'stamp',
      line: 'Ještě jedno razítko? Dohraj 3 hry!',
      href: '/1/games',
    });
    expect(
      chooseSuggestion({ challenges: null, practice: null, fresh: null, world: WORLD }),
    ).toMatchObject({ kind: 'world', href: WORLD });
  });

  it('never names the child and never says a zero', () => {
    for (const challenges of [null, [challenge('play', false)], [challenge('games', true)]])
      for (const practice of [null, PRACTICE])
        for (const fresh of [null, FRESH]) {
          const s = chooseSuggestion({ challenges, practice, fresh, world: WORLD });
          expect(s.line).not.toMatch(/\b0\b/);
          expect(s.line).not.toMatch(/Ahoj,/);
        }
  });

  it('practice leads to the subject with the most waiting, the first on a tie', () => {
    expect(
      practiceFirst([
        { count: 1, s: 'a' },
        { count: 3, s: 'b' },
        { count: 3, s: 'c' },
      ]),
    ).toEqual({
      count: 3,
      s: 'b',
    });
    expect(practiceFirst([])).toBeNull();
  });
});
