import { describe, expect, it } from 'vitest';
import {
  getScoreTier,
  getTimeTier,
  getTimerIcon,
  scoreMedal,
  scoreScoring,
  scoring,
} from './scoring.js';

const gold = '🥇';
const silver = '🥈';
const bronze = '🥉';

describe('getScoreTier', () => {
  it.each([
    [1, gold],
    [0.9, gold],
    [0.89, silver],
    [0.6, silver],
    [0.59, bronze],
    [0, bronze],
  ])('ratio %s gives %s', (ratio, emoji) => {
    expect(getScoreTier(scoreScoring, ratio).emoji).toBe(emoji);
  });
});

describe('getTimeTier', () => {
  const pexeso = scoring.pexeso;
  if (pexeso.type !== 'time') throw new Error('pexeso must be time based');

  it.each([
    // 6 pairs: gold below 120 s, silver below 240 s
    [119, 6, gold],
    [120, 6, silver],
    [239, 6, silver],
    [240, 6, bronze],
  ])('%s s for %s pairs gives %s', (seconds, pairs, emoji) => {
    expect(getTimeTier(pexeso, seconds, pairs).emoji).toBe(emoji);
  });
});

describe('getTimerIcon', () => {
  it('is empty for score based modes', () => {
    expect(getTimerIcon('score', 5)).toBe('');
  });

  it('counts one unit when no total is given', () => {
    expect(getTimerIcon('chain', 9)).toBe(gold);
    expect(getTimerIcon('chain', 10)).toBe(silver);
    expect(getTimerIcon('chain', 20)).toBe(bronze);
  });

  it('follows the time tiers for chain (10 s / 20 s per card)', () => {
    expect(getTimerIcon('chain', 29, 3)).toBe(gold);
    expect(getTimerIcon('chain', 30, 3)).toBe(silver);
    expect(getTimerIcon('chain', 60, 3)).toBe(bronze);
  });
});

describe('scoreMedal', () => {
  it('uses the score tiers and survives an empty game', () => {
    expect([scoreMedal(9, 10), scoreMedal(6, 10), scoreMedal(5, 10), scoreMedal(0, 0)]).toEqual([
      '🥇',
      '🥈',
      '🥉',
      '🥉',
    ]);
  });
});
