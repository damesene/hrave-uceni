import { describe, expect, it } from 'vitest';
import { ENGLISH_GAMES } from '#lib/curriculum/games.js';
import { CUSTOM_WORD_SET, GRADE, routes } from './routes.js';

describe('routes', () => {
  it('builds the English URLs for a category and the custom selection', () => {
    expect(routes.english.home(GRADE)).toBe('/english');
    expect(routes.english.picker(GRADE)).toBe('/english/custom/select');
    expect(routes.english.wordSet(GRADE, 'unit5')).toBe('/english/unit5');
    expect(routes.english.wordSet(GRADE, CUSTOM_WORD_SET)).toBe('/english/custom');
    for (const game of ENGLISH_GAMES) {
      expect(routes.english.game(GRADE, 'unit5', game)).toBe(`/english/unit5/${game}`);
      expect(routes.english.game(GRADE, CUSTOM_WORD_SET, game)).toBe(`/english/custom/${game}`);
    }
  });

  it('puts the result in the results URL', () => {
    expect(routes.english.results(GRADE, 'unit5', { correct: 8, total: 10, mode: 'score' })).toBe(
      '/english/unit5/results?correct=8&total=10',
    );
    expect(
      routes.english.results(GRADE, CUSTOM_WORD_SET, {
        correct: 3,
        total: 3,
        time: 20,
        mode: 'chain',
      }),
    ).toBe('/english/custom/results?correct=3&total=3&time=20&mode=chain');
  });

  it('builds the math URLs', () => {
    expect(routes.math.home(GRADE)).toBe('/math');
    expect(routes.math.section(GRADE, 'pyramids')).toBe('/math/pyramids');
    expect(routes.math.learn(GRADE, 'subtraction')).toBe('/math/learn/subtraction');
    expect(routes.math.pyramid(GRADE, 'mixed')).toBe('/math/pyramids/mixed');
    expect(routes.math.cauldron(GRADE)).toBe('/math/cauldron/play');
    expect(routes.math.train(GRADE)).toBe('/math/train/play');
    expect(routes.home()).toBe('/');
    expect(routes.subjectHome(GRADE, 'english')).toBe('/english');
    expect(routes.subjectHome(GRADE, 'math')).toBe('/math');
    expect(routes.english.gameLinks(GRADE, 'unit2').chain).toBe('/english/unit2/chain');
  });
});
