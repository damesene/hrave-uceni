import { describe, expect, it } from 'vitest';
import { ENGLISH_GAMES, MATH_SECTIONS, WORLD_GAMES } from '#lib/curriculum/games.js';
import { SCORING_MODES } from '#lib/data/scoring.js';
import { GAME_IDS, RESULT_MODES } from './batch.js';

describe('the batch format follows the registry', () => {
  it('names every game', () => {
    expect([...GAME_IDS].sort()).toEqual(
      [
        ...ENGLISH_GAMES.map((g) => `english:${g}`),
        ...MATH_SECTIONS.map((g) => `math:${g}`),
        ...WORLD_GAMES.map((g) => `world:${g}`),
      ].sort(),
    );
  });

  it('accepts every scoring mode', () => {
    expect([...RESULT_MODES]).toEqual([...SCORING_MODES]);
  });
});
