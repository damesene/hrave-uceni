import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  getScoreTier,
  getTimeTier,
  getTimerIcon,
  medalReaction,
  resultSummary,
  scoreMedal,
  scoreSummary,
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

describe('done summaries', () => {
  it('scores a scored game with the score tiers', () => {
    expect(scoreSummary(2, 3, 'správných lektvarů')).toEqual({
      medal: '🥈',
      title: 'Dobrá práce!',
      stars: 2,
      score: '2 / 3',
      label: 'správných lektvarů',
      text: 'Ještě trochu trénuj!',
    });
    expect(scoreSummary(0, 0, 'x').medal).toBe(bronze);
  });

  it('shows the time of a time mode played without a mistake', () => {
    expect(resultSummary({ correct: 4, total: 4, mode: 'pexeso', time: 65 })).toEqual({
      medal: gold,
      title: 'Skvělé!',
      stars: 3,
      score: '⏱ 1:05',
      label: 'Všech 4 párů',
      text: 'Jsi šampion!',
    });
  });

  it('falls back to the score without a time', () => {
    expect(resultSummary({ correct: 2, total: 3, mode: 'chain' })).toMatchObject({
      medal: silver,
      score: '2 / 3',
      label: 'správných odpovědí',
    });
  });

  it('formats durations as m:ss', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(29)).toBe('0:29');
    expect(formatDuration(600)).toBe('10:00');
  });
});

describe('the owl on the done screen', () => {
  it('reacts to each medal', () => {
    expect(medalReaction('🥇')).toBe('gold');
    expect(medalReaction('🏆')).toBe('gold');
    expect(medalReaction('🥈')).toBe('silver');
    expect(medalReaction('🥉')).toBe('bronze');
  });

  it('reacts to every tier a game can reach', () => {
    const tiers = [scoreSummary(10, 10, ''), scoreSummary(7, 10, ''), scoreSummary(1, 10, '')];
    expect(tiers.map((t) => medalReaction(t.medal))).toEqual(['gold', 'silver', 'bronze']);
  });
});
