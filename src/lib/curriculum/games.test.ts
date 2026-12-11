import { describe, expect, it } from 'vitest';
import {
  ARITHMETIC_KINDS,
  describe as describeCard,
  ENGLISH_GAME_DEFS,
  ENGLISH_GAMES,
  MATH_GAME_DEFS,
  MATH_SECTIONS,
  PYRAMID_KINDS,
  SUBJECTS,
} from './games.js';
import { MIN_ROUND } from '#lib/games/english/rounds.js';
import { SUBJECT_SETTINGS } from './settings.js';

describe('game registry', () => {
  it('describes every English game and math section, in menu order, once', () => {
    expect(ENGLISH_GAME_DEFS.map((g) => g.slug)).toEqual([...ENGLISH_GAMES]);
    expect(MATH_GAME_DEFS.map((g) => g.slug)).toEqual([...MATH_SECTIONS]);
    expect(SUBJECTS.map((s) => s.id)).toEqual(['english', 'math']);
  });

  it('names only settings that exist, in the game subject', () => {
    for (const game of [...ENGLISH_GAME_DEFS, ...MATH_GAME_DEFS]) {
      const known = Object.keys(SUBJECT_SETTINGS[game.subject].settings);
      for (const id of game.settings) expect(known, `${game.slug}: ${id}`).toContain(id);
    }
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
