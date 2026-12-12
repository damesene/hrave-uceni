import { describe, expect, it } from 'vitest';
import { gameFromParams, resultFromParams, resultToParams, type GameResult } from './results.js';

const parse = (query: string) => resultFromParams(new URLSearchParams(query));

describe('results', () => {
  it('round-trips every kind of result', () => {
    const results: GameResult[] = [
      { correct: 8, total: 10, mode: 'score' },
      { correct: 6, total: 6, mode: 'pexeso', time: 75 },
      { correct: 2, total: 3, mode: 'chain' },
      { correct: 0, total: 1, mode: 'score' },
    ];
    for (const r of results) expect(resultFromParams(resultToParams(r))).toEqual(r);
  });

  it('reads the URLs games wrote before (mode left out means score)', () => {
    expect(parse('correct=8&total=10')).toEqual({ correct: 8, total: 10, mode: 'score' });
    expect(parse('correct=3&total=3&time=20&mode=chain')).toEqual({
      correct: 3,
      total: 3,
      mode: 'chain',
      time: 20,
    });
  });

  it('rejects results no game reports', () => {
    for (const query of [
      '',
      'correct=0&total=0',
      'correct=4&total=3',
      'correct=-1&total=3',
      'correct=1.5&total=3',
      'correct=x&total=3',
      'correct=1&total=3&mode=bogus',
      'correct=1&total=3&time=',
      'correct=1&total=3&time=abc',
      'correct=1&total=3&time=-5',
      `correct=1&total=${'9'.repeat(400)}`,
      `correct=${'9'.repeat(400)}&total=${'9'.repeat(400)}`,
      `correct=1&total=3&time=${'9'.repeat(20)}`,
    ]) {
      expect(parse(query), query).toBeNull();
    }
  });

  it('names the game after the result, and reads it back', () => {
    const params = resultToParams({ correct: 8, total: 10, mode: 'score' }, 'quiz');
    expect(params.toString()).toBe('correct=8&total=10&game=quiz');
    expect(resultFromParams(params)).toEqual({ correct: 8, total: 10, mode: 'score' });
    expect(gameFromParams(params)).toBe('quiz');
  });

  it('has no game for URLs without one or with an unknown one', () => {
    expect(gameFromParams(new URLSearchParams('correct=1&total=1'))).toBeNull();
    expect(gameFromParams(new URLSearchParams('correct=1&total=1&game=chess'))).toBeNull();
  });
});
