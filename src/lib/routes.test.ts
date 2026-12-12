import { describe, expect, it } from 'vitest';
import { ENGLISH_GAMES } from '#lib/curriculum/games.js';
import { CUSTOM_WORD_SET, routes } from './routes.js';

const GRADE = '1';

describe('routes', () => {
  it('builds the English URLs for a category and the custom selection', () => {
    expect(routes.english.home(GRADE)).toBe('/1/english');
    expect(routes.english.picker(GRADE)).toBe('/1/english/custom/select');
    expect(routes.english.wordSet(GRADE, 'unit5')).toBe('/1/english/unit5');
    expect(routes.english.wordSet(GRADE, CUSTOM_WORD_SET)).toBe('/1/english/custom');
    for (const game of ENGLISH_GAMES) {
      expect(routes.english.game(GRADE, 'unit5', game)).toBe(`/1/english/unit5/${game}`);
      expect(routes.english.game(GRADE, CUSTOM_WORD_SET, game)).toBe(`/1/english/custom/${game}`);
    }
  });

  it('names the game in the results URL', () => {
    expect(
      routes.english.results(GRADE, 'unit5', { correct: 8, total: 10, mode: 'score' }, 'quiz'),
    ).toBe('/1/english/unit5/results?correct=8&total=10&game=quiz');
  });

  it('puts the result in the results URL', () => {
    expect(routes.english.results(GRADE, 'unit5', { correct: 8, total: 10, mode: 'score' })).toBe(
      '/1/english/unit5/results?correct=8&total=10',
    );
    expect(
      routes.english.results(GRADE, CUSTOM_WORD_SET, {
        correct: 3,
        total: 3,
        time: 20,
        mode: 'chain',
      }),
    ).toBe('/1/english/custom/results?correct=3&total=3&time=20&mode=chain');
  });

  it('builds the math URLs', () => {
    expect(routes.math.home(GRADE)).toBe('/1/math');
    expect(routes.math.section(GRADE, 'pyramids')).toBe('/1/math/pyramids');
    expect(routes.math.learn(GRADE, 'subtraction')).toBe('/1/math/learn/subtraction');
    expect(routes.math.pyramid(GRADE, 'mixed')).toBe('/1/math/pyramids/mixed');
    expect(routes.math.cauldron(GRADE)).toBe('/1/math/cauldron/play');
    expect(routes.math.train(GRADE)).toBe('/1/math/train/play');
    expect(routes.math.problems('2')).toBe('/2/math/problems/play');
    expect(routes.math.section('2', 'problems')).toBe('/2/math/problems');
    expect(routes.home()).toBe('/');
    expect(routes.gradeHome('2')).toBe('/2');
    expect(routes.english.wordSet('2', 'unit1')).toBe('/2/english/unit1');
    expect(routes.subjectHome(GRADE, 'english')).toBe('/1/english');
    expect(routes.subjectHome(GRADE, 'math')).toBe('/1/math');
    expect(routes.english.gameLinks(GRADE, 'unit2').chain).toBe('/1/english/unit2/chain');
  });

  it('builds the Prvouka URLs', () => {
    expect(routes.world.home('2')).toBe('/2/world');
    expect(routes.subjectHome('2', 'world')).toBe('/2/world');
    expect(routes.world.section('2', 'clock')).toBe('/2/world/clock');
    expect(routes.world.clock('2', 'digital')).toBe('/2/world/clock/digital');
    expect(routes.world.clock('2', 'analog')).toBe('/2/world/clock/analog');
  });
});
