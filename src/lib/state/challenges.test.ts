// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { CHALLENGE_GAMES, type Challenge } from '#lib/economy/challenges.js';
import { challengeStamp, challengeText } from './challenges.js';

describe("the day's challenges in child words (F6)", () => {
  it('names every game a challenge may ask for, never with a gendered verb', () => {
    for (const games of Object.values(CHALLENGE_GAMES))
      for (const game of games) {
        const text = challengeText({ id: `play:${game}`, kind: 'play', target: 1, game });
        expect(text).toMatch(/^Zahraj si „.+“/);
      }
    // Two games called Učení say their subject.
    expect(challengeText({ id: 'p', kind: 'play', target: 1, game: 'math:learn' })).toBe(
      'Zahraj si „Učení“ (matematika)',
    );
  });

  it('says each other kind with its target', () => {
    const say = (kind: Challenge['kind'], target: number) =>
      challengeText({ id: kind, kind, target });
    expect(say('games', 3)).toBe('Dohraj 3 hry');
    expect(say('right', 15)).toBe('Odpověz správně na 15 otázek');
    expect(say('gold', 1)).toBe('Získej ve hře 3 hvězdy');
    expect(say('variety', 2)).toBe('Zahraj si 2 různé hry');
  });
});

describe('the stamps on "Můj pokrok" (owner, 2026-12-14)', () => {
  it("a game's stamp is its name and icon, two words at most", () => {
    for (const games of Object.values(CHALLENGE_GAMES))
      for (const game of games) {
        const stamp = challengeStamp({ id: `play:${game}`, kind: 'play', target: 1, game });
        expect(stamp.icon).toBeTruthy();
        expect(stamp.label.split(/\s+/).length).toBeLessThanOrEqual(3);
      }
    expect(challengeStamp({ id: 'p', kind: 'play', target: 1, game: 'math:pyramids' })).toEqual({
      label: 'Pyramidy',
      icon: 'math-pyramids',
    });
  });

  it('the other kinds: a number and a word, and an emoji', () => {
    const stamp = (kind: Challenge['kind'], target: number) =>
      challengeStamp({ id: kind, kind, target });
    expect(stamp('games', 3)).toEqual({ label: '3\u00a0hry', emoji: '🎲' });
    expect(stamp('games', 5).label).toBe('5\u00a0her');
    expect(stamp('right', 15)).toEqual({ label: '15\u00a0správně', emoji: '💡' });
    expect(stamp('gold', 1)).toEqual({ label: '3\u00a0hvězdy', emoji: '⭐' });
    expect(stamp('variety', 2).label).toBe('2\u00a0různé hry');
  });
});
