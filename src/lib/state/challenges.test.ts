// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { CHALLENGE_GAMES, type Challenge } from '#lib/economy/challenges.js';
import { challengeText } from './challenges.js';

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
