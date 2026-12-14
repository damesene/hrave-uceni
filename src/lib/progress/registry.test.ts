import { describe, expect, it } from 'vitest';
import { ENGLISH_GAMES, MATH_SECTIONS, WORLD_GAMES } from '#lib/curriculum/games.js';
import { GRADE_IDS } from '#lib/curriculum/index.js';
import { SCORING_MODES } from '#lib/data/scoring.js';
import { GAME_IDS, RESULT_MODES } from './batch.js';
import { RECORDED_GRADES } from './grades.js';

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

  it('takes every grade, and no other', () => {
    expect([...RECORDED_GRADES]).toEqual([...GRADE_IDS]);
  });

  it('accepts every scoring mode', () => {
    expect([...RESULT_MODES]).toEqual([...SCORING_MODES]);
  });
});
