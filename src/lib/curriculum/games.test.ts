import { describe, expect, it } from 'vitest';
import {
  ARITHMETIC_KINDS,
  CLOCK_KINDS,
  describe as describeCard,
  ENGLISH_GAME_DEFS,
  ENGLISH_GAMES,
  MATH_GAME_DEFS,
  MATH_SECTIONS,
  PYRAMID_KINDS,
  SUBJECTS,
  WORLD_GAME_DEFS,
  WORLD_GAMES,
} from './games.js';
import { MIN_ROUND } from '#lib/games/english/rounds.js';

describe('game registry', () => {
  it('describes every English game and math section, in menu order, once', () => {
    expect(ENGLISH_GAME_DEFS.map((g) => g.slug)).toEqual([...ENGLISH_GAMES]);
    expect(MATH_GAME_DEFS.map((g) => g.slug)).toEqual([...MATH_SECTIONS]);
    expect(WORLD_GAME_DEFS.map((g) => g.slug)).toEqual([...WORLD_GAMES]);
    expect(SUBJECTS.map((s) => s.id)).toEqual(['english', 'math', 'world']);
  });

  // hasRound is an exact (exponential) search and pickRound guarantees MIN_ROUND words.
  it('needs at most MIN_ROUND words per game', () => {
    for (const game of ENGLISH_GAME_DEFS)
      expect(game.minWords ?? 1, game.slug).toBeLessThanOrEqual(MIN_ROUND);
  });

  it('lists the variants the routes accept', () => {
    const variants = Object.fromEntries(MATH_GAME_DEFS.map((g) => [g.slug, g.variants]));
    expect(variants.learn).toEqual(ARITHMETIC_KINDS);
    expect(variants.pyramids).toEqual(PYRAMID_KINDS);
    expect(MATH_GAME_DEFS.find((g) => g.slug === 'problems')?.variants).toBeUndefined();
    expect(WORLD_GAME_DEFS.find((g) => g.slug === 'clock')?.variants).toEqual(CLOCK_KINDS);
  });

  it('has a description for both card languages', () => {
    for (const game of ENGLISH_GAME_DEFS) {
      expect(describeCard(game, 'cs')).not.toBe('');
      expect(describeCard(game, 'en')).not.toBe('');
    }
    const quiz = ENGLISH_GAME_DEFS.find((g) => g.slug === 'quiz')!;
    expect(describeCard(quiz, 'cs')).not.toBe(describeCard(quiz, 'en'));
  });
});
